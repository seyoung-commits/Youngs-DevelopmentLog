// The standalone edition speaks the same protocol as the Spring game endpoints.
// No local score or clear is ever posted to a server account.
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('blink.duck.' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key, value) {
  try {
    localStorage.setItem('blink.duck.' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export const stages = Array.from({ length: 21 }, (_, i) => {
  const w = Math.floor(i / 7) + 1,
    n = (i % 7) + 1,
    boss = n === 7;
  return {
    id: w + '-' + n,
    boss,
    requiredPlays: boss ? 5 : 3,
    flashCount: n + [1, 3, 2][w - 1],
    rule:
      w === 1
        ? 'CLASSIC'
        : w === 2
          ? 'COLOR_SPLIT'
          : boss
            ? 'COLOR_SPLIT_SIMULTANEOUS'
            : 'SIMULTANEOUS',
    simultaneousSteps: w !== 3 ? 0 : n < 4 ? 1 : 2,
    consecutiveSimultaneous: w === 3 && n >= 5,
    nextStageId: i === 20 ? null : boss ? w + 1 + '-1' : w + '-' + (n + 1),
  };
});
export function recordRule(round) {
  return {
    rule:
      round < 5
        ? 'CLASSIC'
        : round < 9
          ? 'COLOR_SPLIT'
          : round < 13
            ? 'SIMULTANEOUS'
            : 'COLOR_SPLIT_SIMULTANEOUS',
    flashCount: 2 + Math.floor((round - 1) / 2),
    simultaneousSteps: round < 9 ? 0 : round < 11 ? 1 : 2,
    consecutiveSimultaneous: true,
  };
}
const pick = (n) => Math.floor(Math.random() * n);
export const split = (rule) => rule.startsWith('COLOR_SPLIT');
export function generate(rule) {
  let available = Array.from({ length: rule.flashCount }, (_, i) => i);
  const colors = available.map((i) => (split(rule.rule) && i % 2 === 0 ? 'RED' : 'ORANGE'));
  for (let i = colors.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [colors[i], colors[j]] = [colors[j], colors[i]];
  }
  const pairs = [];
  for (let i = 0; i < rule.simultaneousSteps; i++) {
    const index = available.splice(pick(available.length), 1)[0];
    pairs.push(index);
    if (!rule.consecutiveSimultaneous) available = available.filter((n) => Math.abs(n - index) > 1);
  }
  const [a, b] = pairs;
  if (split(rule.rule) && b != null && colors[a] === colors[b]) {
    const j = colors.findIndex((c) => c !== colors[b]);
    [colors[b], colors[j]] = [colors[j], colors[b]];
  }
  return colors.map((color, i) => {
    const first = 1 + pick(9),
      second = 1 + pick(8);
    return {
      color,
      cells: pairs.includes(i) ? [first, second >= first ? second + 1 : second] : [first],
    };
  });
}
export function calculate(round, steps, elapsedMs) {
  const base = 100 + (round - 1) * 20;
  const gimmicks =
    Number(split(recordRule(round).rule)) + steps.filter((s) => s.cells.length === 2).length;
  const average = elapsedMs / steps.reduce((n, s) => n + s.cells.length, 0);
  const speedMultiplier = 1 + Math.max(0, Math.min(0.2, (1200 - average) / 4000));
  const gimmickMultiplier = 1.8 ** gimmicks;
  return {
    base,
    gimmicks,
    gimmickMultiplier,
    speedMultiplier,
    points: Math.round(base * gimmickMultiplier * speedMultiplier),
  };
}
function sequence(rule) {
  const steps = generate(rule);
  let phase = split(rule.rule) ? 'RED_INPUT' : 'CLASSIC_INPUT',
    inputCount = 0;
  let expected = phase === 'RED_INPUT' ? steps.filter((s) => s.color === 'RED') : steps;
  return {
    steps,
    status: () => ({ phase, inputCount, inputTotal: expected.length }),
    press(cells) {
      const target = expected[inputCount].cells;
      if (cells.length !== target.length || !target.every((n) => cells.includes(n))) return 'miss';
      if (++inputCount < expected.length) return 'more';
      if (phase !== 'RED_INPUT') return 'pass';
      expected = steps.filter((s) => s.color === 'ORANGE');
      phase = 'ORANGE_INPUT';
      inputCount = 0;
      return 'switch';
    },
  };
}
export function createLocal(now = () => performance.now()) {
  let id = 0,
    current;
  function active(token) {
    if (token !== id || !current) throw new Error('Expired turn');
    return current;
  }
  function newRecord() {
    let round = 1,
      score = 0,
      lastRoundScore = null,
      personalBest = null,
      finishReason = null;
    let play = sequence(recordRule(round)),
      budget = 7000,
      since = null;
    const left = () => Math.max(0, budget - (since == null ? 0 : now() - since));
    function snapshot(show = false) {
      return {
        gameId: id,
        round,
        score,
        lastRoundScore,
        personalBest,
        finishReason,
        clearedRounds: round - 1,
        ...recordRule(round),
        ...play.status(),
        acceptingInput: since != null,
        remainingMs: Math.ceil(left()),
        steps: show ? play.steps : null,
      };
    }
    function end(reason) {
      finishReason = reason;
      budget = 0;
      since = null;
      return snapshot();
    }
    return {
      snapshot,
      act(type, turn, cells) {
        if (finishReason) return snapshot();
        if (type === 'quit') return end('QUIT');
        if (turn.round !== round || turn.phase !== play.status().phase) throw new Error('Stale input');
        if (left() <= 0) return end('TIMEOUT');
        if (type === 'ready' && since == null) since = now();
        if (type !== 'move') return snapshot();
        if (since == null) throw new Error('Input closed');
        const remaining = left(),
          verdict = play.press(cells);
        if (verdict === 'miss') return end('WRONG_INPUT');
        if (verdict === 'more') return snapshot();
        since = null;
        if (verdict === 'switch') {
          budget = remaining;
          return snapshot();
        }
        lastRoundScore = calculate(round, play.steps, 7000 - remaining);
        score += lastRoundScore.points;
        budget = 7000;
        play = sequence(recordRule(++round));
        return snapshot(true);
      },
    };
  }
  return {
    async start(stageId) {
      const stage = stages.find((s) => s.id === stageId);
      let play = sequence(stage),
        completedPlays = 0,
        finished = false;
      const progress = () => ({
        ...play.status(),
        currentPlay: Math.min(stage.requiredPlays, completedPlays + 1),
        completedPlays,
        requiredPlays: stage.requiredPlays,
      });
      current = {
        move(cells) {
          if (finished) throw new Error('Finished');
          const verdict = play.press(cells);
          if (verdict === 'miss') {
            finished = true;
            return { progress: { ...progress(), phase: 'FAILED' } };
          }
          if (verdict !== 'pass') return { progress: progress() };
          if (++completedPlays === stage.requiredPlays) {
            finished = true;
            return { progress: { ...progress(), phase: 'CLEARED' }, nextStageId: stage.nextStageId };
          }
          play = sequence(stage);
          return { progress: progress(), nextSteps: play.steps };
        },
      };
      return { gameId: ++id, stageId, progress: progress(), steps: play.steps };
    },
    move: async (token, cells) => active(token).move(cells),
    async startRecord() {
      id++;
      current = newRecord();
      return current.snapshot(true);
    },
    readyRecord: async (token, turn) => active(token).act('ready', turn),
    moveRecord: async (token, turn, cells) => active(token).act('move', turn, cells),
    timeoutRecord: async (token, turn) => active(token).act('timeout', turn),
    quitRecord: async (token) => active(token).act('quit'),
  };
}

export function deviceProgress(api, list = async () => stages) {
  let cleared = read('cleared', []),
    best = read('best', null),
    stageId;
  const remember = (key, value) => {
    if (!save(key, value)) window.dispatchEvent(new Event('blink-storage'));
  };
  async function result(promise) {
    const run = await promise;
    if (['TIMEOUT', 'WRONG_INPUT'].includes(run.finishReason)) {
      if (!best || run.score > best.score) {
        best = { rank: 1, nickname: '잠꾸러기', score: run.score, clearedRounds: run.clearedRounds };
        remember('best', best);
      }
      return { ...run, personalBest: best.score };
    }
    return run;
  }
  return {
    ...api,
    ranking: async () => (best ? [best] : []),
    async list() {
      const all = await list();
      return all.map((s, i) => ({
        ...s,
        cleared: cleared.includes(s.id),
        unlocked: i === 0 || cleared.includes(s.id) || cleared.includes(all[i - 1].id),
      }));
    },
    async start(id) {
      const index = stages.findIndex((s) => s.id === id);
      if (index < 0 || (index > 0 && !cleared.includes(stages[index - 1].id)))
        throw new Error('Locked stage');
      stageId = id;
      return api.start(id);
    },
    async move(token, cells) {
      const playing = stageId;
      const update = await api.move(token, cells);
      if (update.progress.phase === 'CLEARED' && !cleared.includes(playing)) {
        cleared = [...cleared, playing];
        remember('cleared', cleared);
      }
      return update;
    },
    moveRecord: (...args) => result(api.moveRecord(...args)),
    timeoutRecord: (...args) => result(api.timeoutRecord(...args)),
    readyRecord: (...args) => result(api.readyRecord(...args)),
  };
}
