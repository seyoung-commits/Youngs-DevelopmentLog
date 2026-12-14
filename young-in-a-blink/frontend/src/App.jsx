import React, { useEffect, useState } from 'react';
import { createGameApi, getLeaderboard, getSession, getStages } from './api.js';
import { createLocal, deviceProgress } from './local.js';
import { audible, toggleSound, unlock, music, effect } from './sound.js';
import { GameScreen, Sprite } from './GameScreen.jsx';
import { AuthForm } from './AuthForm.jsx';
import title from './dream/title.webp';
import duck from './dream/duck.webp';
import clock from './dream/clock.webp';
import attic from './dream/attic.webp';
import cushion from './dream/cushion.webp';

import sunset from './dream/sunset.webp';
import tower from './dream/tower.webp';
const art = [duck, clock, attic, cushion, sunset, tower].map((src) => {
  const img = new Image();
  img.src = src;
  return img;
});
const worlds = ['달빛 다락방', '노을 솜사탕', '새벽 시계탑'];
const names = {
  CLASSIC: '순서 기억',
  COLOR_SPLIT: '색 분리',
  SIMULTANEOUS: '동시 점등',
  COLOR_SPLIT_SIMULTANEOUS: '색 분리 + 동시 점등',
};
const how = {
  CLASSIC: '시계가 춤출 때 켜진 칸을 같은 순서로 눌러. 같은 칸이 또 켜지면 한 번 더!',
  COLOR_SPLIT: '두 색을 따로 기억해. 빨강을 순서대로 다 누른 뒤, 주황을 순서대로 눌러.',
  SIMULTANEOUS: '함께 켜진 두 칸은 두 손가락이나 키 두 개로 동시에 눌러. 첫 칸을 누른 채 0.1초 안에!',
  COLOR_SPLIT_SIMULTANEOUS: '빨강부터, 다음은 주황! 같은 색 두 칸이 함께 켜지면 동시에 눌러.',
};
const icons = {
  sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  book: 'M12 6q-5-4-10-1v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14',
  cup: 'M6 3h12v6a6 6 0 0 1-12 0z M6 5H2q0 7 5 6 M18 5h4q0 7-5 6 M12 15v5 M7 21h10',
  clock: 'M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 9v5l3 1 M3 5l3-3 M18 2l3 3',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3',
};
function Icon({ name }) {
  return (
    <svg
      width="1.15em"
      height="1.15em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}
async function connect() {
  if (location.protocol !== 'file:') {
    try {
      const session = await getSession();
      const api = createGameApi(session.accounts);
      if (session.accounts)
        return { ...session, api: { ...api, list: getStages, ranking: getLeaderboard } };
      await getStages();
      return { ...session, api: deviceProgress(api, getStages) };
    } catch {
      return { unavailable: true };
    }
  }
  return { local: true, api: deviceProgress(createLocal()) };
}
function Ranking({ ranking, accounts }) {
  return (
    <>
      <h2>{accounts ? '꿈나라 순위표' : '이 기기 최고 기록'}</h2>
      {!ranking.length ? (
        <p>
          아직 기록이 없어.
          <br />첫 번째 기록의 주인공이 되어 봐!
        </p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>이름</th>
                <th>점수</th>
                <th>통과</th>
              </tr>
            </thead>
            <tbody>
              {ranking.slice(0, 20).map((r) => (
                <tr key={r.rank}>
                  <td>{r.rank}</td>
                  <td>{r.nickname}</td>
                  <td>{r.score.toLocaleString()}점</td>
                  <td>{r.clearedRounds}R</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!accounts && <p className="sub">브라우저에 기록과 진행도를 저장해.</p>}
    </>
  );
}
const route = [
  [43, 81],
  [67, 72],
  [51, 63],
  [30, 55],
  [48, 46],
  [68, 37],
  [50, 27],
];
function MapScreen({ stages, world, setWorld, onSelect, onHome, busy }) {
  const group = stages.slice((world - 1) * 7, world * 7);
  const focus = group.find((s) => s.unlocked && !s.cleared);
  return (
    <section className={'map world' + world}>
      <div className="mapArt" />
      <div className="mapBar">
        <button className="roundBtn" onClick={onHome} aria-label="메인으로">
          <Icon name="back" />
        </button>
        <h2>
          {world} · {worlds[world - 1]}
        </h2>
        <span>{group.filter((s) => s.cleared).length}/7</span>
      </div>
      <svg className="trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {route.slice(1).map(([x, y], i) => (
          <line
            key={i}
            x1={route[i][0]}
            y1={route[i][1]}
            x2={x}
            y2={y}
            stroke={group[i]?.cleared ? '#ffdb78' : '#dfd4ff'}
            strokeWidth=".7"
            strokeDasharray="1.4 1.5"
          />
        ))}
      </svg>
      {group.map((s, i) => (
        <button
          key={s.id}
          className={
            'node ' +
            (s === focus ? 'current ' : '') +
            (s.cleared ? 'won ' : '') +
            (s.boss ? 'boss' : '')
          }
          disabled={busy || !s.unlocked}
          onClick={() => onSelect(s)}
          aria-label={
            s.id + (s.boss ? ' 보스' : '') + (s.cleared ? ' 클리어' : s.unlocked ? ' 도전' : ' 잠김')
          }
          style={{ left: route[i][0] + '%', top: route[i][1] + '%' }}
        >
          <span>{s.cleared ? '✓' : !s.unlocked ? <Icon name="lock" /> : s.boss ? '♛' : '★'}</span>
          {s.id}
        </button>
      ))}
      <nav className="worldNav">
        <button
          className="roundBtn"
          aria-label="이전 월드"
          disabled={world === 1}
          onClick={() => setWorld(world - 1)}
        >
          <Icon name="back" />
        </button>
        <div>
          {names[group[0].rule]}
          <div className="dots">
            {[1, 2, 3].map((n) => (
              <i key={n} className={world === n ? 'active' : ''} />
            ))}
          </div>
        </div>
        <button
          className="roundBtn"
          aria-label="다음 월드"
          disabled={world === 3}
          onClick={() => setWorld(world + 1)}
        >
          <Icon name="next" />
        </button>
      </nav>
    </section>
  );
}
export function App() {
  const [session, setSession] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [ranking, setRanking] = useState([]),
    [stages, setStages] = useState([]),
    [world, setWorld] = useState(1);
  const [game, setGame] = useState(null),
    [modal, setModal] = useState(''),
    [selected, setSelected] = useState(null);
  const [destination, setDestination] = useState(''),
    [sound, setSound] = useState(audible);
  const api = session?.api;
  useEffect(() => {
    let active = true;
    connect().then((s) => {
      if (!active) return;
      setSession(s);
      if (s.unavailable) return;
      s.api
        .ranking()
        .then(setRanking)
        .catch(() => setError('순위를 불러오지 못했어.'));
      try {
        const stageId = sessionStorage.getItem('blink.resume');
        if (stageId && (!s.accounts || s.user)) openMap(s.api, stageId);
      } catch {}
    });
    const warn = () => setError('저장 공간이 부족해. 이번 진행은 창을 닫으면 사라져.');
    window.addEventListener('blink-storage', warn);
    return () => {
      active = false;
      window.removeEventListener('blink-storage', warn);
    };
  }, []);
  useEffect(() => {
    music(!game);
    return () => music(false);
  }, [game]);
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(''), 4500);
    return () => clearTimeout(timer);
  }, [error]);
  function resume(id) {
    try {
      if (id) sessionStorage.setItem('blink.resume', id);
      else sessionStorage.removeItem('blink.resume');
    } catch {}
  }
  async function task(fn) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      if (e.status === 401) {
        resume(null);
        setSession((s) => ({ ...s, user: null }));
        setGame(null);
        setStages([]);
        setModal('');
        setError('로그인이 만료됐어. 다시 로그인해 줘.');
      } else setError('연결을 확인한 뒤 다시 시도해 줘.');
    } finally {
      setBusy(false);
    }
  }
  async function openMap(client = api, restart = null) {
    return task(async () => {
      const list = await client.list();
      const next =
        list.find((s) => s.id === restart && s.unlocked) ??
        list.find((s) => s.unlocked && !s.cleared) ??
        list.at(-1);
      setWorld(Number((restart ? next.id : (game?.stage?.id ?? next.id))[0]));
      setStages(list);
      setGame(null);
      setModal('');
      resume(null);
      if (restart && next.id === restart) await launch(next, client);
    });
  }
  function choose(mode) {
    if (session.accounts && !session.user) {
      setDestination(mode);
      setModal('auth');
    } else if (mode === 'record') setModal('record');
    else openMap();
  }
  async function login(fields, register) {
    if (register) await api.register(fields);
    let user;
    try {
      user = await api.login(fields);
    } catch (problem) {
      problem.created = register;
      throw problem;
    }

    setSession({ ...session, user });
    setModal('');
    if (destination === 'record') setModal('record');
    else if (destination === 'story') await openMap();
  }
  async function home() {
    return task(async () => {
      if (game && !game.stage)
        await api
          .quitRecord(game.initial.gameId)
          .catch(() => setError('서버가 종료 요청을 받았는지 확인할 수 없어.'));
      resume(null);
      setGame(null);
      setStages([]);
      setModal('');
      setRanking(await api.ranking());
    });
  }
  async function launch(stage, client = api) {
    if (game && !game.stage) await client.quitRecord(game.initial.gameId).catch(() => {});
    await Promise.all(art.map((img) => img.decode()));
    const initial = stage ? await client.start(stage.id) : await client.startRecord();
    resume(stage?.id);
    effect('start');
    setGame({ initial, stage });
    setModal('');
  }
  function next() {
    task(async () => {
      const list = await api.list();
      const stage = list.find((s) => s.id === game.stage.nextStageId && s.unlocked);
      if (!stage) throw new Error('Locked');
      setStages(list);
      setWorld(Number(stage.id[0]));
      if (stage.id.endsWith('-1')) {
        setGame(null);
        resume(null);
        setSelected(stage);
        setModal('stage');
      } else await launch(stage);
    });
  }
  const volume = (
    <button
      className="roundBtn"
      aria-label={sound ? '소리 끄기' : '소리 켜기'}
      onClick={() => setSound(toggleSound())}
    >
      <Icon name={sound ? 'sound' : 'mute'} />
    </button>
  );
  const close = () => {
    if (!busy) setModal('');
  };
  return (
    <main
      onPointerDownCapture={unlock}
      onKeyDownCapture={unlock}
      onClickCapture={(e) => {
        if (e.target.closest('button:not(.cell)')) {
          unlock();
          effect('tap');
        }
      }}
    >
      <div className="phone">
        {!game && !stages.length && (
          <section className="home" inert={!!modal}>
            <div className="sparkles" aria-hidden="true">
              {Array.from({ length: 15 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    left: ((i * 37) % 94) + 2 + '%',
                    top: ((i * 59) % 73) + 4 + '%',
                    animationDelay: -i * 0.36 + 's',
                  }}
                >
                  ✦
                </i>
              ))}
            </div>
            <div className="tools">
              {volume}
              <button className="roundBtn" onClick={() => setModal('help')} aria-label="게임 방법">
                ?
              </button>
            </div>
            <h1>
              <img src={title} alt="눈깜빡할새" />
            </h1>
            <div className="tag">✦　딱 5분만 더!　✦</div>
            <div className="modes">
              <button className="action" onClick={() => choose('story')} disabled={!api || busy}>
                <Icon name="book" />
                스토리 모드
                <Icon name="next" />
              </button>
              <button
                className="action secondary"
                onClick={() => choose('record')}
                disabled={!api || busy}
              >
                <Icon name="clock" />
                기록 모드
                <Icon name="next" />
              </button>
              <button className="rankLink" onClick={() => setModal('ranks')} disabled={!api || busy}>
                <Icon name="cup" />
                {session?.accounts ? '순위표' : '최고 기록'}　
                {ranking.length ? ranking[0].score.toLocaleString() + '점' : '—'} <Icon name="next" />
              </button>
            </div>
            {session?.unavailable && (
              <button className="user" onClick={() => location.reload()}>
                서버 연결 재시도
              </button>
            )}
            {session?.accounts && !session.user && (
              <button
                className="user"
                onClick={() => {
                  setDestination('home');
                  setModal('auth');
                }}
              >
                로그인 · 회원가입
              </button>
            )}
            {session?.user && (
              <button
                className="user"
                disabled={busy}
                onClick={() =>
                  task(async () => {
                    const user = await api.profile();
                    setSession({ ...session, user });
                    setModal('account');
                  })
                }
              >
                {session.user.nickname}
              </button>
            )}
          </section>
        )}
        {!game && stages.length > 0 && (
          <MapScreen
            {...{ stages, world, setWorld, busy }}
            onHome={home}
            onSelect={(s) => {
              setSelected(s);
              setModal('stage');
            }}
          />
        )}
        {game && (
          <GameScreen
            {...game}
            key={game.initial.gameId}
            api={api}
            onRestart={() => task(() => launch(game.stage))}
            onBack={() => openMap()}
            onHome={home}
            busy={busy}
            onNext={next}
            soundButton={volume}
          />
        )}
        {modal && (
          <div
            className="veil"
            onClick={(e) => {
              if (e.target === e.currentTarget && modal !== 'auth') close();
            }}
          >
            {modal === 'auth' ? (
              <AuthForm onSubmit={login} onClose={close} />
            ) : (
              <section className="panel" role="dialog" aria-modal="true">
                <button className="roundBtn close" aria-label="닫기" disabled={busy} onClick={close}>
                  ×
                </button>
                {modal === 'account' && (
                  <>
                    <h2>내 꿈 기록</h2>
                    <p className="sub">아이디　{session.user.loginId}</p>
                    <p>
                      스토리　{session.user.clearedStages} / 21
                      <br />
                      최고 점수　
                      {session.user.bestScore == null
                        ? '아직 기록이 없어'
                        : session.user.bestScore.toLocaleString() + '점'}
                    </p>
                    <form
                      className="auth"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const name = e.currentTarget.elements.nickname.value.trim();
                        if (!name) {
                          setError('닉네임을 입력해 줘.');
                          return;
                        }
                        task(async () => {
                          const user = await api.rename(name);
                          setSession({ ...session, user });
                          setRanking(await api.ranking());
                          setModal('');
                        });
                      }}
                    >
                      <label htmlFor="rename">닉네임</label>
                      <input
                        id="rename"
                        defaultValue={session.user.nickname}
                        name="nickname"
                        required
                        maxLength={40}
                        autoComplete="nickname"
                      />
                      <button className="action" disabled={busy}>
                        닉네임 저장
                      </button>
                    </form>
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() =>
                        task(async () => {
                          await api.logout();
                          resume(null);
                          setSession({ ...session, user: null });
                          close();
                        })
                      }
                    >
                      로그아웃
                    </button>
                  </>
                )}
                {modal === 'ranks' && <Ranking ranking={ranking} accounts={session.accounts} />}
                {modal === 'stage' && (
                  <>
                    <div className="resultActor">
                      <Sprite kind="clock" frame={selected.boss ? 11 : 3} />
                    </div>
                    <h2>
                      {selected.id} · {names[selected.rule]}
                    </h2>
                    <b className="chip">
                      {selected.boss ? '왕알람 · ' : ''}
                      {selected.requiredPlays}판 연속 성공　·　점등 {selected.flashCount}회
                    </b>
                    {selected.id === '1-1' && (
                      <p>
                        “딱 5분만 더 자고 싶은데…”
                        <br />
                        거울 속 춤을 따라 해서 알람을 꺼 줘!
                      </p>
                    )}
                    <p>{how[selected.rule]}</p>
                    <button
                      className="action"
                      disabled={busy}
                      onClick={() => task(() => launch(selected))}
                    >
                      시작하기
                    </button>
                  </>
                )}
                {modal === 'record' && (
                  <>
                    <div className="resultActor">
                      <Sprite kind="duck" frame={3} />
                    </div>
                    <h2>7초 도전</h2>
                    <p>
                      시범이 끝나면 7초 안에 따라 해!
                      <br />
                      빠르고 정확할수록 점수가 높아져.
                    </p>
                    <p className="sub">
                      5라운드부터 빨강 먼저, 다음은 주황.
                      <br />
                      9라운드부터 두 칸은 동시에!
                      <br />
                      13라운드부터 두 규칙을 함께 적용해.
                    </p>
                    <p className="sub">직접 그만두면 점수가 저장되지 않아.</p>
                    <button
                      className="action secondary"
                      disabled={busy}
                      onClick={() => task(() => launch(null))}
                    >
                      도전 시작
                    </button>
                  </>
                )}
                {modal === 'help' && (
                  <>
                    <h2>꿈속 댄스 대결</h2>
                    <p>
                      알람시계가 춤추면 불빛을 기억해.
                      <br />
                      오리가 나오면 같은 순서로 눌러!
                    </p>
                    <p className="sub">
                      한 판을 맞힐 때마다 거울을 넘어 알람에 한 방! 일반은 3번, 왕알람은 5번. 틀리면 그
                      라운드 첫 판부터야.
                    </p>
                    <p>
                      두 색이 나오면 빨강 먼저, 다음은 주황.
                      <br />
                      같이 켜진 두 칸은 동시에 꾹!
                    </p>
                    <div className="keys">
                      {[...'QWEASDZXC'].map((c) => (
                        <kbd key={c}>{c}</kbd>
                      ))}
                    </div>
                    <p className="sub">
                      PC는 위 키, 모바일은 칸을 직접 눌러.
                      <br />
                      {session?.accounts
                        ? '로그인 후 계정에 저장해.'
                        : '진행과 기록은 이 브라우저에 저장해.'}
                    </p>
                  </>
                )}
              </section>
            )}
          </div>
        )}
        {error && (
          <div className="error toast" role="alert">
            {error}
          </div>
        )}
      </div>
    </main>
  );
}
