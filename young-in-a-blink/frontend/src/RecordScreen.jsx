import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameBoard, colorTitles, phaseCueMs, useFlashPlayback } from './GameBoard.jsx';

const formatScore = new Intl.NumberFormat('ko-KR');
const finishTitles = { WRONG_INPUT: '순서를 놓쳤어요', TIMEOUT: '시간 초과', QUIT: '도전을 종료했어요' };
const ruleNames = {
  CLASSIC: '클래식',
  COLOR_SPLIT: '빨강과 주황',
  SIMULTANEOUS: '동시 점등',
  COLOR_SPLIT_SIMULTANEOUS: '색 분리 + 동시 점등',
};

export function RecordScreen({ initial, api, onHome, onRestart, busyStarting }) {
  const [run, setRun] = useState(initial);
  const [playback, setPlayback] = useState(initial.steps);
  const [cue, setCue] = useState(false);
  const [error, setError] = useState('');
  const [deadline, setDeadline] = useState(null);
  const [remaining, setRemaining] = useState(initial.remainingMs);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const turn = useMemo(() => ({ round: run.round, phase: run.phase }), [run.round, run.phase]);
  const ready = run.acceptingInput && !run.finishReason && !playback && !cue && !error && !submitting && remaining > 0;

  const perform = useCallback(async operation => {
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    try {
      const next = await operation();
      setRun(next);
      setRemaining(next.remainingMs);
      setDeadline(next.acceptingInput ? performance.now() + next.remainingMs : null);
      if (next.steps) {
        setPlayback(next.steps);
      } else if (!next.finishReason && !next.acceptingInput) {
        setCue(true);
      }
    } catch {
      setDeadline(null);
      setError('서버에서 입력을 확인하지 못했어요. 새로 도전해 주세요.');
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }, []);

  const openInput = useCallback(() => perform(() => api.readyRecord(initial.gameId, turn)),
    [api, initial.gameId, perform, turn]);

  const lit = useFlashPlayback(playback, () => {
    setPlayback(null);
    openInput();
  });

  useEffect(() => {
    if (!cue) return;
    const timer = setTimeout(() => {
      setCue(false);
      openInput();
    }, phaseCueMs);
    return () => clearTimeout(timer);
  }, [cue, openInput]);

  useEffect(() => {
    if (deadline === null) return;
    function tick() {
      const left = Math.max(0, deadline - performance.now());
      setRemaining(left);
      if (left === 0 && !busy.current) {
        perform(() => api.timeoutRecord(initial.gameId, turn));
      }
    }
    const timer = setInterval(tick, 30);
    return () => clearInterval(timer);
  }, [api, deadline, initial.gameId, perform, turn]);

  const move = useCallback(cells => perform(() => api.moveRecord(initial.gameId, turn, cells)),
    [api, initial.gameId, perform, turn]);

  const stateText = run.finishReason ? finishTitles[run.finishReason]
    : playback ? '순서를 기억하세요'
    : colorTitles[run.phase];

  return (
    <section className={`play record ${run.finishReason ? (run.finishReason === 'QUIT' ? '' : 'failed') : playback ? '' : run.phase.toLowerCase()}`} aria-label="기록 모드 게임판">
      <div className="game-heading">
        <button className="text-button map-return" onClick={onHome}>
          {run.finishReason ? '← 메인' : '← 그만하기'}
        </button>
        <h1>기록 모드</h1>
        <p className="muted">{run.round}라운드 · {ruleNames[run.rule]}</p>
      </div>
      <div className="record-stats">
        <span>누적 점수 <strong>{formatScore.format(run.score)}점</strong></span>
        <span>남은 시간 <strong aria-label="남은 시간">{(remaining / 1000).toFixed(1)}초</strong></span>
      </div>
      <progress className={`record-timer ${remaining <= 2000 ? 'low' : ''}`} max="7000" value={remaining} aria-label="라운드 제한 시간" />
      <p className="game-status" role="status">{stateText}</p>
      {run.finishReason ? (
        <div className="record-result">
          <p>{run.clearedRounds}라운드 통과</p>
          {run.personalBest !== null && <p>내 최고 기록 <strong>{formatScore.format(run.personalBest)}점</strong></p>}
        </div>
      ) : (
        <GameBoard ready={ready} lit={lit} allowChord={run.simultaneousSteps > 0} onMove={move} />
      )}
      {run.lastRoundScore && (
        <p className="muted control-hint">
          직전 라운드 +{formatScore.format(run.lastRoundScore.points)}점 · 기믹 ×{run.lastRoundScore.gimmickMultiplier.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}
          {' '}· 속도 ×{run.lastRoundScore.speedMultiplier.toFixed(2)}
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {(run.finishReason || error) && (
        <div className="game-actions">
          <button className="primary" onClick={onRestart} disabled={busyStarting}>다시 도전</button>
        </div>
      )}
    </section>
  );
}
