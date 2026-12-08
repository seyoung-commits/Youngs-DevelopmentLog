import assert from 'node:assert/strict';
import test from 'node:test';
import { CHORD_WINDOW_MS, createChordInput } from '../src/chord-input.js';

function setup(options = {}) {
  const received = [];
  const timers = new Map();
  let timerId = 0;
  const inputs = createChordInput({
    onInput: cells => received.push(cells),
    schedule(fn) {
      timers.set(++timerId, fn);
      return timerId;
    },
    cancel: id => timers.delete(id),
    ...options,
  });
  return { inputs, received, timers };
}

test('a held pair at exactly 100ms submits one grouped move', () => {
  const { inputs, received, timers } = setup();
  inputs.press(4, 'keyboard', 1000);
  inputs.press(2, 'keyboard', 1000 + CHORD_WINDOW_MS);
  inputs.release(2, 'keyboard');
  inputs.release(4, 'keyboard');
  assert.deepEqual(received, [[4, 2]]);
  assert.equal(timers.size, 0);
});

test('releasing the first cell makes a quick second tap a separate move', () => {
  const { inputs, received } = setup();
  inputs.press(2, 1, 1000);
  inputs.release(2, 1);
  inputs.press(4, 2, 1030);
  inputs.release(4, 2);
  assert.deepEqual(received, [[2], [4]]);
});

test('a pair at 101ms sends only the first cell', () => {
  const { inputs, received } = setup();
  inputs.press(2, 'keyboard', 1000);
  inputs.press(4, 'keyboard', 1101);
  assert.deepEqual(received, [[2]]);
});

test('a single held cell is sent when the window expires and reset cancels pending input', () => {
  const { inputs, received, timers } = setup();
  inputs.press(2, 1, 1000);
  timers.values().next().value();
  assert.deepEqual(received, [[2]]);
  inputs.release(2, 1);
  inputs.press(4, 2, 1200);
  inputs.reset();
  assert.equal(timers.size, 0);
  assert.deepEqual(received, [[2]]);
});

test('one-cell levels submit immediately and ignore holding the same key', () => {
  const { inputs, received } = setup({ allowChord: false });
  inputs.press(2, 'keyboard', 1000);
  inputs.press(2, 'keyboard', 1010);
  assert.deepEqual(received, [[2]]);
});
