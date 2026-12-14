import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stages,
  generate,
  calculate,
  createLocal,
  deviceProgress,
  recordRule,
  split,
} from '../src/local.js';

const answer = (steps) =>
  steps.filter((s) => s.color === 'RED').concat(steps.filter((s) => s.color === 'ORANGE'));
test('all 21 stages and 69 plays, locking, first clears, replay and restart', async () => {
  const api = deviceProgress(createLocal());
  const storage = new Map();
  globalThis.localStorage = { setItem: (k, v) => storage.set(k, v), getItem: (k) => storage.get(k) };
  try {
    await assert.rejects(api.start('1-2'));
    let n = 0;
    for (const [i, stage] of stages.entries()) {
      assert.equal((await api.list()).filter((s) => s.unlocked).length, i + 1);
      const game = await api.start(stage.id);
      let steps = game.steps;
      for (let p = 1; p <= (i % 7 === 6 ? 5 : 3); p++) {
        let update;
        for (const step of answer(steps)) {
          update = await api.move(game.gameId, step.cells.slice().reverse());
        }
        n++;
        assert.equal(update.progress.completedPlays, p);
        assert.equal(update.progress.phase === 'CLEARED', p === stage.requiredPlays);
        steps = update.nextSteps;
      }
      assert.equal((await api.list())[i].cleared, true);
    }
    assert.equal(n, 69);
    const reloaded = deviceProgress(createLocal());
    assert.equal((await reloaded.list()).filter((s) => s.cleared).length, 21);
    const game = await reloaded.start('1-1');
    for (const step of game.steps) await reloaded.move(game.gameId, step.cells);
    const miss = await reloaded.move(game.gameId, [4, 7]);
    assert.equal(miss.progress.phase, 'FAILED');
    assert.equal((await reloaded.start('1-1')).progress.currentPlay, 1);
  } finally {
    delete globalThis.localStorage;
  }
});
test('sequence length, distinct cells, separated pairs, balanced colors and boss pairs', () => {
  assert.deepEqual(
    stages.map((s) => s.flashCount),
    [2, 3, 4, 5, 6, 7, 8, 4, 5, 6, 7, 8, 9, 10, 3, 4, 5, 6, 7, 8, 9],
  );
  for (const rule of [...stages, ...Array.from({ length: 20 }, (_, i) => recordRule(i + 1))]) {
    for (let repeat = 0; repeat < 120; repeat++) {
      const steps = generate(rule),
        pairs = steps.filter((s) => s.cells.length === 2);
      assert.equal(steps.length, rule.flashCount);
      assert.equal(pairs.length, rule.simultaneousSteps);
      for (const { cells } of steps) {
        assert.equal(cells.length, new Set(cells).size);
        assert.ok(cells.every((c) => c >= 1 && c <= 9));
      }
      if (rule.id === '3-4') assert.ok(steps.indexOf(pairs[1]) - steps.indexOf(pairs[0]) > 1);
      if (split(rule.rule)) {
        assert.equal(steps.filter((s) => s.color === 'RED').length, Math.ceil(steps.length / 2));
        if (pairs.length === 2) assert.notEqual(pairs[0].color, pairs[1].color);
      }
    }
  }
});
test('record progress through round 15 with 600ms color cue excluded, then timeout', async () => {
  let time = 0;
  const api = createLocal(() => time);
  let state = await api.startRecord();
  const id = state.gameId;
  let score = 0;
  for (let round = 1; round <= 15; round++) {
    assert.equal(state.round, round);
    assert.equal(state.simultaneousSteps, round < 9 ? 0 : round < 11 ? 1 : 2);
    const steps = state.steps;
    assert.equal(steps.length, 2 + Math.floor((round - 1) / 2));
    time += 8000;
    state = await api.readyRecord(id, state);
    assert.equal(state.remainingMs, 7000);
    let elapsed = 0;
    for (const step of answer(steps)) {
      if (!state.acceptingInput) {
        time += 600;
        state = await api.readyRecord(id, state);
        assert.equal(state.remainingMs, 7000 - elapsed);
      }
      time += 300;
      elapsed += 300;
      state = await api.moveRecord(id, state, step.cells);
    }
    score += Math.round(
      (100 + (round - 1) * 20) *
        1.8 **
          (Number((round >= 5 && round <= 8) || round >= 13) + (round < 9 ? 0 : round < 11 ? 1 : 2)) *
        1.2,
    );
    assert.equal(state.score, score);
  }
  state = await api.readyRecord(id, state);
  time += 7000;
  state = await api.timeoutRecord(id, state);
  assert.equal(state.finishReason, 'TIMEOUT');
  assert.equal(state.clearedRounds, 15);
  assert.equal(state.score, score);
});
test('speed interpolation, score rounding, wrong move and quitting', async () => {
  const steps = generate(recordRule(5));
  assert.equal(calculate(5, steps, 1600).points, 389);
  assert.equal(calculate(5, steps, 3200).speedMultiplier, 1.1);
  assert.equal(calculate(5, steps, 5000).speedMultiplier, 1);
  const api = createLocal();
  const run = await api.startRecord();
  await api.readyRecord(run.gameId, run);
  assert.equal((await api.moveRecord(run.gameId, run, [1, 2])).finishReason, 'WRONG_INPUT');
  const next = await api.startRecord();
  assert.equal((await api.quitRecord(next.gameId)).finishReason, 'QUIT');
});
