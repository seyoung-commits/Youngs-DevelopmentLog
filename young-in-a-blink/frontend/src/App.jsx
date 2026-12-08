import React, { useEffect, useMemo, useState } from 'react';
import { createGameApi, getLeaderboard, getSession, getStages } from './api.js';
import { GameScreen } from './GameScreen.jsx';
import { RecordScreen } from './RecordScreen.jsx';

const worldNames = ['클래식', '빨강과 주황', '동시 점등'];
const formatScore = new Intl.NumberFormat('ko-KR');

export function App() {
  const [session, setSession] = useState(null);
  const [stages, setStages] = useState([]);
  const [ranking, setRanking] = useState([]);
  const [screen, setScreen] = useState('home');
  const [destination, setDestination] = useState(null);
  const [game, setGame] = useState(null);
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const api = useMemo(() => createGameApi(session?.mysql ?? false), [session?.mysql]);

  useEffect(() => {
    let active = true;
    Promise.all([getSession(), getLeaderboard()])
      .then(([nextSession, list]) => {
        if (!active) return;
        setSession(nextSession);
        setRanking(list);
      })
      .catch(() => {
        if (active) setError('서버에 연결할 수 없어요. Spring 서버를 실행하고 새로고침해 주세요.');
      });
    return () => { active = false; };
  }, []);

  async function start(stage) {
    setBusy(true);
    setError('');
    try {
      const data = await api.start(stage.id);
      setGame({ data, stage });
    } catch (problem) {
      setError(problem.status === 403 ? '아직 열리지 않은 라운드예요.' : '게임을 시작하지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function goToMap() {
    setGame(null);
    setScreen('story');
    setError('');
    try {
      setStages(await getStages());
    } catch {
      setError('라운드 목록을 다시 불러오지 못했어요.');
    }
  }

  async function startRecord() {
    setBusy(true);
    setError('');
    try {
      if (record) await api.quitRecord(record.gameId);
      setRecord(await api.startRecord());
      setScreen('record');
    } catch {
      setError('기록 모드를 시작하지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function choose(mode) {
    if (session.mysql && !session.user) {
      setDestination(mode);
      setScreen('auth');
    } else if (mode === 'record') {
      await startRecord();
    } else {
      await goToMap();
    }
  }

  async function goHome() {
    setError('');
    try {
      if (record) await api.quitRecord(record.gameId);
      setRecord(null);
      setGame(null);
      setScreen('home');
      if (session) setRanking(await getLeaderboard());
    } catch {
      setError('게임 종료나 순위 조회를 확인하지 못했어요.');
    }
  }

  async function login(fields, register) {
    if (register) await api.register(fields);
    const user = await api.login({ loginId: fields.loginId, password: fields.password });
    setSession({ mysql: true, user });
    if (destination === 'record') await startRecord();
    else await goToMap();
  }

  async function logout() {
    try {
      if (record) await api.quitRecord(record.gameId);
      await api.logout();
      setSession({ mysql: true, user: null });
      setRecord(null);
      setGame(null);
      setScreen('home');
      setRanking(await getLeaderboard());
    } catch {
      setError('로그아웃하지 못했어요. 다시 시도해 주세요.');
    }
  }

  return (
    <div className="app">
      <header className="site-header">
        <button className="wordmark" onClick={goHome}>
          <span className="wordmark-light" aria-hidden="true" /> In a Blink
        </button>
        {session?.user && (
          <div className="account">
            <span>{session.user.nickname}</span>
            <button className="text-button" onClick={logout}>로그아웃</button>
          </div>
        )}
      </header>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {!session && !error && <p role="status">게임을 불러오는 중…</p>}
        {session && screen === 'home' && <Home ranking={ranking} busy={busy} onChoose={choose} />}
        {screen === 'auth' && <AuthForm onSubmit={login} />}
        {screen === 'record' && record && (
          <RecordScreen key={record.gameId} initial={record} api={api} onHome={goHome} onRestart={startRecord} busyStarting={busy} />
        )}
        {screen === 'story' && (game ? (
          <GameScreen
            key={game.data.gameId}
            game={game.data}
            stage={game.stage}
            api={api}
            onMap={goToMap}
            onRestart={() => start(game.stage)}
            busyStarting={busy}
          />
        ) : (
          <StageMap stages={stages} busy={busy} onSelect={start} />
        ))}
      </main>
    </div>
  );
}

function Home({ ranking, busy, onChoose }) {
  return (
    <section className="home">
      <h1>눈깜빡할새</h1>
      <section className="ranking" aria-labelledby="ranking-title">
        <h2 id="ranking-title">기록 모드 순위</h2>
        {ranking.length === 0 ? <p className="muted">아직 등록된 기록이 없어요.</p> : (
          <table>
            <thead><tr><th scope="col">순위</th><th scope="col">닉네임</th><th scope="col">최고 점수</th><th scope="col">통과</th></tr></thead>
            <tbody>
              {ranking.map(entry => (
                <tr key={entry.rank}>
                  <td>{entry.rank}</td><td>{entry.nickname}</td>
                  <td>{formatScore.format(entry.score)}</td><td>{entry.clearedRounds}라운드</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <div className="mode-buttons">
        <button className="primary" onClick={() => onChoose('story')} disabled={busy}>스토리 모드</button>
        <button className="primary" onClick={() => onChoose('record')} disabled={busy}>기록 모드</button>
      </div>
    </section>
  );
}

function AuthForm({ onSubmit }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit(Object.fromEntries(new FormData(event.currentTarget)), register);
    } catch (problem) {
      if (problem.status === 409) setError('이미 사용 중인 아이디예요.');
      else if (problem.status === 401) setError('아이디와 비밀번호를 확인해 주세요.');
      else setError('입력값과 서버 연결을 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth">
      <h1>눈깜빡할새</h1>
      <p className="muted">로그인하고 스토리 진행을 이어가세요.</p>
      <form onSubmit={submit}>
        <label>아이디<input required name="loginId" autoComplete="username" /></label>
        {register && <label>닉네임<input required name="nickname" autoComplete="nickname" maxLength={40} /></label>}
        <label>비밀번호<input required name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{register ? '가입하고 시작' : '로그인'}</button>
      </form>
      <button className="text-button" disabled={busy} onClick={() => { setRegister(!register); setError(''); }}>
        {register ? '로그인으로 돌아가기' : '회원가입'}
      </button>
    </section>
  );
}

function StageMap({ stages, busy, onSelect }) {
  return (
    <section className="map">
      <div className="map-heading">
        <h1>눈깜빡할새</h1>
        <p className="muted">스토리 지도에서 도전할 라운드를 고르세요.</p>
      </div>
      <div className="worlds">
        {worldNames.map((name, index) => {
          const world = index + 1;
          return (
            <section className="world" key={name}>
              <h2>{world}월드 <span>{name}</span></h2>
              <div className="stage-grid">
                {stages.filter(stage => stage.id.startsWith(`${world}-`)).map(stage => (
                  <button
                    type="button"
                    key={stage.id}
                    className={`stage ${stage.boss ? 'boss' : ''}`}
                    disabled={busy || !stage.unlocked}
                    onClick={() => onSelect(stage)}
                  >
                    <strong>{stage.id}</strong>
                    <span>{stage.cleared ? '클리어' : stage.boss ? '보스' : stage.unlocked ? '도전 가능' : '잠김'}</span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
