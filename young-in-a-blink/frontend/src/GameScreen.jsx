import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameBoard, colorTitles, phaseCueMs, useFlashPlayback } from './GameBoard.jsx';

export function GameScreen({ game, stage, api, onMap, onRestart, busyStarting }) {
  const [progress, setProgress] = useState(game.progress);
  const [playback, setPlayback] = useState(game.steps);
  const [cue, setCue] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const lit = useFlashPlayback(playback, () => setPlayback(null));
  const state = progress.phase;
  const finished = state === 'CLEARED' || state === 'FAILED';
  const ready = !playback && !cue && !finished && !error && !submitting;

  useEffect(() => {
    if (!cue) return;
    const timer = setTimeout(() => setCue(false), phaseCueMs);
    return () => clearTimeout(timer);
  }, [cue]);

  const submit = useCallback(async cells => {
    if (busy.current) return;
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
  }, [api, game.gameId]);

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
      <GameBoard ready={ready} lit={lit} allowChord={stage.simultaneousSteps > 0} onMove={submit} />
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
