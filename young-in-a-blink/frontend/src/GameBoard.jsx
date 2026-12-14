import React, { useLayoutEffect, useRef, useState } from 'react';
import { createChordInput } from './chord-input.js';
const keys = [...'QWEASDZXC'];
export function GameBoard({ ready, lit, allowChord, onMove, glow }) {
  const [held, setHeld] = useState([]);
  const collector = useRef(null);
  const options = useRef({ ready, onMove });

  useLayoutEffect(() => {
    options.current = { ready, onMove };
    if (!ready) collector.current?.reset();
  }, [ready, onMove]);

  useLayoutEffect(() => {
    const inputs = createChordInput({
      enabled: () => options.current.ready,
      allowChord,
      onHeld: setHeld,
      onInput(cells) {
        options.current.onMove(cells);
      },
    });
    collector.current = inputs;

    function cellFor(event) {
      return keys.findIndex((key) => event.code === `Key${key}`) + 1;
    }
    function keyDown(event) {
      const cell = cellFor(event);
      if (!cell || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (!event.repeat) inputs.press(cell, 'keyboard', event.timeStamp);
    }
    function keyUp(event) {
      const cell = cellFor(event);
      if (cell) inputs.release(cell, 'keyboard');
    }
    document.addEventListener('keydown', keyDown);
    document.addEventListener('keyup', keyUp);
    window.addEventListener('blur', inputs.reset);
    return () => {
      document.removeEventListener('keydown', keyDown);
      document.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', inputs.reset);
      inputs.reset();
      collector.current = null;
    };
  }, [allowChord]);

  return (
    <div className="board" aria-label="3×3 불빛 칸">
      {keys.map((key, index) => {
        const cell = index + 1;
        const color = lit?.cells.includes(cell)
          ? lit.color.toLowerCase()
          : glow?.includes(cell)
            ? 'mint'
            : '';
        return (
          <button
            type="button"
            key={cell}
            aria-label={`${cell}번 칸 · ${key}`}
            aria-disabled={!ready}
            aria-pressed={held.includes(cell)}
            className={`cell ${color}`}
            onPointerDown={(event) => {
              if (event.button !== 0 || !ready) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              collector.current?.press(cell, event.pointerId, event.timeStamp);
            }}
            onPointerUp={(event) => collector.current?.release(cell, event.pointerId)}
            onLostPointerCapture={(event) => collector.current?.release(cell, event.pointerId)}
            onPointerCancel={() => collector.current?.reset()}
            onClick={(event) => {
              if (event.detail === 0 && ready) {
                collector.current?.press(cell, 'activation', event.timeStamp);
                collector.current?.release(cell, 'activation');
              }
            }}
          >
            <span aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
