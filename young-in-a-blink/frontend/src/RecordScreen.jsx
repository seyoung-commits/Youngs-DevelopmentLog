import React from 'react';
const number = new Intl.NumberFormat('ko-KR');
export function RecordHud({ run, remaining }) {
  return (
    <div className="recordHud">
      <strong>{run.round}라운드</strong>
      <strong>{number.format(run.score)}점</strong>
      <b className={remaining < 2000 ? 'urgent' : ''}>{(remaining / 1000).toFixed(1)}초</b>
      <i style={{ width: remaining / 70 + '%' }} />
    </div>
  );
}
export function Multiplier({ run }) {
  const s = run.lastRoundScore;
  return (
    s && (
      <small className="multi">
        +{number.format(s.points)}점　기믹 ×{Number(s.gimmickMultiplier.toFixed(3))}　속도 ×
        {s.speedMultiplier.toFixed(2)}
      </small>
    )
  );
}
export function RecordResult({ run }) {
  return (
    <>
      <h2>{run.finishReason === 'TIMEOUT' ? '시간 초과!' : '순서를 놓쳤어!'}</h2>
      <div className="total">{number.format(run.score)}점</div>
      <p>
        {run.clearedRounds}라운드 통과
        <br />내 최고 기록　{number.format(run.personalBest ?? run.score)}점
      </p>
      <Multiplier run={run} />
    </>
  );
}
