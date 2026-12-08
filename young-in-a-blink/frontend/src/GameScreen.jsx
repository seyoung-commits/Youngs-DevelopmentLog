import React, { useEffect, useRef, useState } from 'react';
import { createChordInput } from './chord-input.js';

const keys = ['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C'];
const colorTitles = {
  CLASSIC_INPUT: '본 순서대로 눌러보세요',
  RED_INPUT: '빨간 불빛 순서대로 누르세요',
  ORANGE_INPUT: '주황 불빛 순서대로 누르세요',
};
const flashOnMs = 500;
const flashOffMs = 200;
const phaseCueMs = 600;

export function GameScreen({ game, stage, api, onMap, onRestart, busyStarting }) {
  const [progress, setProgress] = useState(game.progress);
  const [playback, setPlayback] = useState(game.steps);
  const [lit, setLit] = useState(null);
  const [cue, setCue] = useState(false);
  const [held, setHeld] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const allowInput = useRef(false);
  const collector = useRef(null);
  const state = progress.phase;
  const finished = state === 'CLEARED' || state === 'FAILED';
  const ready = !playback && !cue && !finished && !error && !submitting;

  useEffect(() => {
    if (!playback) return;
    let index = 0;
    let timer;
    function showNext() {
      const step = playback[index++];
      setLit(step);
      timer = setTimeout(() => {
        setLit(null);
        if (index === playback.length) setPlayback(null);
        else timer = setTimeout(showNext, flashOffMs);
      }, flashOnMs);
    }
    timer = setTimeout(showNext, phaseCueMs);
    return () => clearTimeout(timer);
  }, [playback]);

  useEffect(() => {
    if (!cue) return;
    const timer = setTimeout(() => setCue(false), phaseCueMs);
    return () => clearTimeout(timer);
  }, [cue]);

  useEffect(() => {
    allowInput.current = ready;
    if (!ready) collector.current?.reset();
  }, [ready]);

  useEffect(() => {
    const inputs = createChordInput({
      enabled: () => allowInput.current && !busy.current,
      allowChord: stage.simultaneousSteps > 0,
      onHeld: setHeld,
      async onInput(cells) {
        busy.current = true;
        setSubmitting(true);
        try {
          const update = await api.move(game.gameId, cells);
          setProgress(update.progress);
          if (update.nextSteps) setPlayback(update.nextSteps);
          else if (update.progress.phase === 'ORANGE_INPUT' && update.progress.inputCount === 0) setCue(true);
        } catch {
          setError('입력을 확인하지 못했어요. 다시 도전해 주세요.');
        } finally {
          busy.current = false;
          setSubmitting(false);
        }
      },
    });
    collector.current = inputs;

    function cellFor(event) {
      return keys.findIndex(key => event.code === `Key${key}`) + 1;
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
  }, [api, game.gameId, stage.simultaneousSteps]);

  const status = state === 'CLEARED' ? '라운드 클리어'
    : state === 'FAILED' ? '순서를 놓쳤어요'
    : playback ? '순서를 기억하세요'
    : colorTitles[state];

  return (
    <section className={`play ${playback ? '' : state.toLowerCase()}`} aria-label="게임판">
      <div className="game-heading">
        <button className="text-button map-return" onClick={onMap}>← 스토리 지도</button>
        <h1>{stage.id} {stage.boss ? '보스' : '라운드'}</h1>
        <p className="muted play-count">{progress.currentPlay} / {progress.requiredPlays}판</p>
      </div>
      <p className="game-status" role="status">{status}</p>
      <div className="board" aria-label="3×3 불빛 칸">
        {keys.map((key, index) => {
          const cell = index + 1;
          const color = lit?.cells.includes(cell) ? lit.color.toLowerCase() : '';
          return (
            <button
              type="button"
              key={cell}
              aria-label={`${cell}번 칸 · ${key}`}
              aria-disabled={!ready}
              aria-pressed={held.includes(cell)}
              className={`cell ${color}`}
              onPointerDown={event => {
                if (event.button !== 0 || !ready) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                collector.current?.press(cell, event.pointerId, event.timeStamp);
              }}
              onPointerUp={event => collector.current?.release(cell, event.pointerId)}
              onLostPointerCapture={event => collector.current?.release(cell, event.pointerId)}
              onPointerCancel={() => collector.current?.reset()}
              onClick={event => {
                if (event.detail === 0 && ready) {
                  collector.current?.press(cell, 'activation', event.timeStamp);
                  collector.current?.release(cell, 'activation');
                }
              }}
            >
              <span>{key}</span>
            </button>
          );
        })}
      </div>
      {!finished && !error && (
        <p className="muted control-hint">
          {stage.simultaneousSteps > 0 ? '두 칸이 함께 켜지면 키 두 개 또는 손가락 두 개로 동시에 누르세요.' : '보드의 키를 누르거나 칸을 직접 누르세요.'}
        </p>
      )}
      {error && <p role="alert" className="error">{error}</p>}
      {(finished || error) && (
        <div className="game-actions">
          <button className="primary" onClick={state === 'CLEARED' ? onMap : onRestart} disabled={busyStarting}>
            {state === 'CLEARED' ? '지도에서 계속' : '다시 도전'}
          </button>
        </div>
      )}
    </section>
  );
}
