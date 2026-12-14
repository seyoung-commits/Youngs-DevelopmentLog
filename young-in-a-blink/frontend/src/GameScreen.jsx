import React, { useEffect, useRef, useState } from 'react';
import { GameBoard } from './GameBoard.jsx';
import { RecordHud, RecordResult, Multiplier } from './RecordScreen.jsx';
import { effect, sing } from './sound.js';
import { split } from './local.js';

const beat = { intro: 650, lit: 500, gap: 200, switch: 600 };
const cues = {
  intro: '잘 봐!',
  show: '잘 봐!',
  gap: '잘 봐!',
  switch: '주황 차례!',
  answer: '따라 해!',
  open: '준비!',
  leap: '성공!',
  hit: '한 방!',
  matched: '정답!',
  score: '성공!',
  counter: '앗!',
  miss: '꽥!',
  result: '끝!',
  error: '앗!',
};
const watching = ['intro', 'show', 'gap'];
const isWatch = (phase) => watching.includes(phase);
const pips = ['✦', '✦', '✦', '✦', '✦'];

export function Sprite({ kind, frame = 10 }) {
  const index = frame - 1;
  return (
    <span
      className={'sprite ' + kind}
      role="img"
      aria-label={kind === 'duck' ? '잠옷 오리' : '알람시계'}
      style={{ backgroundPosition: ((index % 4) * 100) / 3 + '% ' + Math.floor(index / 4) * 50 + '%' }}
    />
  );
}
function Scene({ phase, pose, world, boss }) {
  const clock = isWatch(phase) || phase === 'hit' || phase === 'counter';
  const frame =
    phase === 'hit' || phase === 'miss'
      ? 12
      : phase === 'counter' || phase === 'leap'
        ? 11
        : pose?.length
          ? Math.min(...pose)
          : 10;
  return (
    <div className={'scene ' + phase + ' world' + world}>
      <div className="attic" />
      <div className="shadow" />
      <div
        className={
          'actor ' +
          (clock ? 'rival' : 'player') +
          (boss && clock ? ' king' : '') +
          (pose ? ' jump' : '')
        }
        key={phase + frame}
      >
        <Sprite kind={clock ? 'clock' : 'duck'} frame={frame} />
        {boss && clock && phase !== 'hit' && <span className="crown">♛</span>}
      </div>
      {pose && (
        <div className="notes" key={pose.join('-')}>
          <b>♪</b>
          <b>{pose.length === 2 ? '♫' : '♬'}</b>
        </div>
      )}
      {['leap', 'counter'].includes(phase) && (
        <div className="burst">
          {Array.from({ length: 22 }, (_, i) => (
            <i key={i} style={{ '--a': i * 137.5 + 'deg', '--dist': 23 + (i % 6) * 5 + 'cqw' }} />
          ))}
        </div>
      )}
      {phase === 'hit' && <div className="swirl" />}
    </div>
  );
}

// The server owns the puzzle and the record deadline. Only the presentation
// steps and a FIFO of physically received taps are managed by the screen.
export function GameScreen({
  initial,
  stage,
  api,
  onBack,
  onRestart,
  onNext,
  onHome,
  busy,
  soundButton,
}) {
  const record = !stage;
  const [turn, setTurn] = useState(initial);
  const [phase, setPhase] = useState('intro');
  const [pause, setPause] = useState(false);
  const [index, setIndex] = useState(0);
  const [steps, setSteps] = useState(initial.steps);
  const [glow, setGlow] = useState(null);
  const [remaining, setRemaining] = useState(7000);
  const play = record ? turn : turn.progress;
  const rule = stage?.rule ?? turn.rule;
  const color = split(rule);
  const pairs = (stage ?? turn).simultaneousSteps;
  const progress = record ? turn.round : play.currentPlay;
  const world = record ? (turn.round < 5 ? 1 : turn.round < 9 ? 2 : 3) : Number(stage.id[0]);
  const machine = useRef({
    active: true,
    queue: [],
    working: false,
    open: false,
    deadline: 0,
    turn: initial,
  });
  const m = machine.current;
  const id = initial.gameId;
  const lit = phase === 'show' ? steps[index] : null;
  const ready = phase === 'answer' && !pause;
  const ended = phase === 'result' || phase === 'error';
  const success = !record && play.phase === 'CLEARED';
  const last = success && stage.id === '3-7';

  useEffect(() => {
    m.active = true;
    return () => {
      m.active = false;
      clearTimeout(m.glowTimer);
    };
  }, [m]);
  function stop() {
    m.open = false;
    m.queue.length = 0;
    m.deadline = 0;
  }
  function fail() {
    stop();
    setPause(false);
    setPhase('error');
  }
  function apply(next) {
    m.turn = next;
    setTurn(next);
    if (record) {
      setRemaining(next.remainingMs);
      m.deadline = next.acceptingInput ? performance.now() + next.remainingMs : 0;
    }
  }
  function update(next) {
    if (!m.active) return;
    const p = record ? next : next.progress;
    if (next.finishReason || p.phase === 'FAILED') {
      stop();
      apply(next);
      setPhase('counter');
      effect('miss');
    } else if (next.nextSteps || next.steps || p.phase === 'CLEARED') {
      stop();
      m.pending = next;
      setPhase('matched');
    } else if (p.phase === 'ORANGE_INPUT' && p.inputCount === 0 && !next.acceptingInput) {
      stop();
      apply(next);
      setPhase('switch');
      effect('tap');
    } else {
      apply(next);
    }
  }
  function begin(next) {
    apply(next);
    if (next.finishReason) {
      update(next);
      return;
    }
    m.open = true;
    setGlow(null);
    setPhase('answer');
  }
  function open() {
    if (!record) {
      begin(m.turn);
      return;
    }
    setPhase('open');
    const { round, phase: input } = m.turn;
    api
      .readyRecord(id, { round, phase: input })
      .then((next) => {
        if (m.active) begin(next);
      })
      .catch(fail);
  }
  async function drain() {
    if (m.working) return;
    m.working = true;
    try {
      while (m.active && m.open && m.queue.length) {
        const cells = m.queue.shift(),
          { round, phase: input } = m.turn;
        const next = record
          ? await api.moveRecord(id, { round, phase: input }, cells)
          : await api.move(id, cells);
        update(next);
      }
    } catch {
      fail();
    } finally {
      m.working = false;
    }
  }
  function press(cells) {
    if (!ready || !m.open || (m.deadline && performance.now() >= m.deadline)) return;
    setGlow(cells);
    clearTimeout(m.glowTimer);
    m.glowTimer = setTimeout(() => setGlow(null), 225);
    sing(cells, true);
    m.queue.push(cells);
    drain();
  }
  useEffect(() => {
    if (!record || phase !== 'answer') return;
    const timer = setInterval(async () => {
      if (!m.open || !m.deadline) return;
      const left = Math.max(0, m.deadline - performance.now());
      setRemaining(left);
      if (left > 0 || m.working) return;
      m.working = true;
      try {
        const { round, phase: input } = m.turn;
        update(await api.timeoutRecord(id, { round, phase: input }));
      } catch {
        fail();
      } finally {
        m.working = false;
      }
    }, 25);
    return () => clearInterval(timer);
  }, [phase, record, id]);

  useEffect(() => {
    if (pause) return;
    let timer;
    const after = (ms, fn) => {
      timer = setTimeout(fn, ms);
    };
    function show() {
      sing(steps[index].cells);
      setPhase('show');
    }
    function finishHit() {
      const next = m.pending;
      apply(next);
      setGlow(null);
      if (next.progress?.phase === 'CLEARED') {
        effect('clear');
        setPhase('result');
      } else {
        setIndex(0);
        setSteps(next.nextSteps ?? next.steps);
        setPhase('intro');
      }
    }
    switch (phase) {
      case 'intro':
        after(beat.intro, show);
        break;
      case 'gap':
        after(beat.gap, show);
        break;
      case 'show':
        after(beat.lit, () => {
          if (index + 1 === steps.length) open();
          else {
            setIndex(index + 1);
            setPhase('gap');
          }
        });
        break;
      case 'switch':
        after(beat.switch, open);
        break;
      case 'matched':
        after(210, () => {
          effect(record ? 'next' : 'crash');
          setPhase(record ? 'score' : 'leap');
        });
        break;
      case 'leap':
        after(460, () => {
          effect('next');
          setPhase('hit');
        });
        break;
      case 'hit':
        after(730, finishHit);
        break;
      case 'score':
        after(620, finishHit);
        break;
      case 'counter':
        after(390, () => {
          effect('crash');
          setPhase('miss');
        });
        break;
      case 'miss':
        after(730, () => setPhase('result'));
        break;
    }
    return () => clearTimeout(timer);
  }, [phase, index, steps, pause]);

  const inputColor =
    phase === 'answer' || phase === 'switch' || phase === 'open'
      ? play.phase === 'RED_INPUT'
        ? 'red'
        : play.phase === 'ORANGE_INPUT'
          ? 'orange'
          : ''
      : '';
  const label =
    phase === 'answer' && color ? (inputColor === 'red' ? '빨강부터!' : '주황 차례!') : cues[phase];
  const count = isWatch(phase) ? (phase === 'show' ? index + 1 : index) : play.inputCount;
  const hint = isWatch(phase)
    ? color
      ? '빨강과 주황을 나눠 기억해!'
      : pairs
        ? '같이 켜진 칸은 동시에!'
        : '불빛 순서를 기억해!'
    : phase === 'answer'
      ? color
        ? (inputColor === 'red' ? '빨간' : '주황') + ' 불빛이 켜졌던 순서대로 누르세요'
        : pairs
          ? '두 칸은 함께 꾹!'
          : '같은 순서로 눌러 봐!'
      : phase === 'switch'
        ? '이제 주황 불빛만!'
        : phase === 'score'
          ? '+' + m.pending.lastRoundScore.points + '점'
          : phase === 'hit'
            ? '알람이 도망간다!'
            : '';
  const allowPause = !record && (isWatch(phase) || phase === 'answer');
  return (
    <section
      className={'play ' + inputColor + ' ' + phase + (record ? ' timed' : '')}
      aria-label="게임판"
    >
      <Scene
        phase={phase}
        pose={
          lit?.cells ?? (phase === 'answer' || phase === 'matched' || phase === 'score' ? glow : null)
        }
        world={world}
        boss={stage?.boss}
      />
      <div className="hud">
        {record ? (
          <RecordHud run={turn} remaining={remaining} />
        ) : (
          <>
            <div className="round">
              {stage.id} · {progress}/{play.requiredPlays}판
            </div>
            <div
              className="gems"
              aria-label={`알람 체력 ${play.requiredPlays - play.completedPlays - (phase === 'hit' ? 1 : 0)}`}
            >
              {pips.slice(0, play.requiredPlays).map((_, i) => (
                <i
                  key={i}
                  className={
                    i >= play.requiredPlays - play.completedPlays - (phase === 'hit' ? 1 : 0)
                      ? 'empty'
                      : ''
                  }
                />
              ))}
            </div>
          </>
        )}
        <button
          className="roundBtn"
          aria-label={record ? '그만하기' : '일시 정지'}
          disabled={busy || (!record && !allowPause) || ended}
          onClick={record ? onHome : () => setPause(true)}
        >
          {record ? '×' : 'Ⅱ'}
        </button>
      </div>
      {record && <Multiplier run={turn} />}
      <div className="deck">
        <div
          className={'banner ' + (isWatch(phase) ? 'showing' : phase === 'answer' ? 'listening' : '')}
          role="status"
        >
          {label}
        </div>
        <GameBoard
          ready={ready}
          lit={lit && { ...lit, color: color ? lit.color : 'PINK' }}
          glow={ready || phase === 'matched' ? glow : null}
          allowChord={pairs > 0}
          onMove={press}
        />
        {hint && (
          <div className="hint">
            {hint}{' '}
            {(isWatch(phase) || phase === 'answer') && (
              <b>
                {count}/{isWatch(phase) ? steps.length : play.inputTotal}
              </b>
            )}
          </div>
        )}
      </div>
      {(ended || pause) && (
        <div className="veil">
          <div className="panel result" role="dialog" aria-modal="true">
            {pause ? (
              <>
                <h2>잠깐, 숨 고르기</h2>
                <p>
                  {stage.id} 라운드 · {progress}/{play.requiredPlays}판
                </p>
                {soundButton}
                <button className="action" onClick={() => setPause(false)}>
                  계속하기
                </button>
              </>
            ) : phase === 'error' ? (
              <>
                <h2>연결이 끊겼어</h2>
                <p>이번 입력을 확인하지 못했어.</p>
              </>
            ) : record ? (
              <RecordResult run={turn} />
            ) : (
              <>
                <div className="resultActor">
                  <Sprite kind={success ? 'clock' : 'duck'} frame={12} />
                </div>
                <h2>{last ? '드디어 꿀잠!' : success ? '알람 끄기 성공!' : '잠이 깨 버렸어!'}</h2>
                <p>
                  {last
                    ? '스물한 개의 꿈을 지나 알람을 모두 껐어. 이제 딱 5분만 더…'
                    : stage.id +
                      ' 라운드 · ' +
                      play.completedPlays +
                      '/' +
                      play.requiredPlays +
                      '판 통과'}
                </p>
              </>
            )}
            {success && (
              <button className="action" onClick={last ? onHome : onNext} disabled={busy}>
                {last ? '처음으로' : '다음 라운드　›'}
              </button>
            )}
            {!success && (
              <button
                className={'action ' + (pause ? 'secondary' : '')}
                onClick={onRestart}
                disabled={busy}
              >
                다시 도전
              </button>
            )}
            <button className="link" disabled={busy} onClick={record ? onHome : onBack}>
              {record ? '메인으로' : '꿈 지도'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
