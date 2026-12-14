export const CHORD_WINDOW_MS = 100;

export function createChordInput({
  onInput,
  onHeld = () => {},
  enabled = () => true,
  allowChord = true,
  schedule = setTimeout,
  cancel = clearTimeout,
}) {
  const held = new Map();
  let first = null;
  let timer = null;

  function takeFirst() {
    const pending = first;
    first = null;
    if (timer !== null) cancel(timer);
    timer = null;
    return pending;
  }

  function submitSingle() {
    const pending = takeFirst();
    if (pending && enabled()) onInput([pending.cell]);
  }

  function press(cell, source, time) {
    if (!enabled() || held.has(cell)) return;
    held.set(cell, source);
    onHeld([...held.keys()]);

    if (!allowChord) {
      onInput([cell]);
    } else if (first === null) {
      first = { cell, time };
      // Let an event exactly on the 100ms boundary reach the timestamp check.
      timer = schedule(submitSingle, CHORD_WINDOW_MS + 1);
    } else if (time - first.time <= CHORD_WINDOW_MS && held.has(first.cell)) {
      const pending = takeFirst();
      onInput([pending.cell, cell]);
    } else {
      submitSingle();
    }
  }

  function release(cell, source) {
    if (held.get(cell) !== source) return;
    held.delete(cell);
    onHeld([...held.keys()]);
    if (first?.cell === cell) submitSingle();
  }

  function reset() {
    takeFirst();
    held.clear();
    onHeld([]);
  }

  return { press, release, reset };
}
