import React, { useEffect, useMemo, useState } from 'react';
import { createGameApi, getSession, getStages } from './api.js';
import { GameScreen } from './GameScreen.jsx';

const worldNames = ['클래식', '빨강과 주황', '동시 점등'];

export function App() {
  const [session, setSession] = useState(null);
  const [stages, setStages] = useState([]);
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const api = useMemo(() => createGameApi(session?.mysql ?? false), [session?.mysql]);

  useEffect(() => {
    let active = true;
    Promise.all([getSession(), getStages()])
      .then(([nextSession, list]) => {
        if (!active) return;
        setSession(nextSession);
        setStages(list);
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
    setError('');
    try {
      setStages(await getStages());
    } catch {
      setError('라운드 목록을 다시 불러오지 못했어요.');
    }
  }

  async function login(fields, register) {
    if (register) await api.register(fields);
    const user = await api.login({ loginId: fields.loginId, password: fields.password });
    setSession({ mysql: true, user });
    await goToMap();
  }

  async function logout() {
    try {
      await api.logout();
      setSession({ mysql: true, user: null });
      await goToMap();
    } catch {
      setError('로그아웃하지 못했어요. 다시 시도해 주세요.');
    }
  }

  return (
    <div className="app">
      <header className="site-header">
        <button className="wordmark" onClick={goToMap}>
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
        {session?.mysql && !session.user && <AuthForm onSubmit={login} />}
        {session && (!session.mysql || session.user) && (game ? (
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
