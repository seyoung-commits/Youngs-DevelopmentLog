import React, { useState } from 'react';

const messages = {
  400: '아이디, 닉네임, 비밀번호 조건을 확인해 줘.',
  401: '아이디 또는 비밀번호가 맞지 않아.',
  403: '세션이 바뀌었어. 새로고침 후 다시 시도해 줘.',
  409: '이미 사용 중인 아이디야.',
  429: '요청이 너무 많아. 1분 후 다시 시도해 줘.',
};

export function AuthForm({ onSubmit, onClose }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (register && !fields.nickname.trim()) {
      setError('닉네임을 입력해 줘.');
      return;
    }
    if (register && !fields.password.trim()) {
      setError('비밀번호를 공백으로만 만들 수 없어.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit(fields, register);
    } catch (problem) {
      if (problem.created) {
        setRegister(false);
        setError('가입 완료! 자동 로그인이 안 됐어. 다시 로그인해 줘.');
      } else {
        setError(messages[problem.status] ?? '서버 연결을 확인하고 다시 시도해 줘.');
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel auth" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button
        type="button"
        className="roundBtn close"
        aria-label="닫기"
        disabled={busy}
        onClick={onClose}
      >
        ×
      </button>
      <div className="moon-mark" aria-hidden="true">
        ✦ ☾ ✦
      </div>
      <h2 id="auth-title">{register ? '회원가입' : '로그인'}</h2>
      <p className="sub">{register ? '순위표에는 닉네임만 공개돼.' : '어제 꾸던 꿈을 이어 가자!'}</p>
      <form onSubmit={submit} key={String(register)}>
        <label htmlFor="login-id">아이디</label>
        <input
          id="login-id"
          required
          name="loginId"
          pattern="[a-zA-Z0-9_]{3,50}"
          maxLength={50}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="username"
          placeholder="영문, 숫자, 밑줄 3~50자"
          title="영문, 숫자, 밑줄 3~50자"
        />
        {register && (
          <>
            <label htmlFor="nickname">닉네임</label>
            <input
              id="nickname"
              required
              name="nickname"
              maxLength={40}
              placeholder="순위표에 표시할 이름"
              autoComplete="nickname"
            />
          </>
        )}
        <label htmlFor="pass">비밀번호</label>
        <div className="passField">
          <input
            id="pass"
            required
            name="password"
            type={visible ? 'text' : 'password'}
            maxLength={128}
            minLength={register ? 8 : undefined}
            placeholder={register ? '8~128자' : '비밀번호 입력'}
            autoComplete={register ? 'new-password' : 'current-password'}
          />
          <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>
            {visible ? '숨김' : '보기'}
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="action" disabled={busy}>
          {busy ? '잠시만…' : register ? '가입하고 시작' : '로그인'}
        </button>
      </form>
      <button
        className="link"
        disabled={busy}
        onClick={() => {
          setRegister(!register);
          setVisible(false);
          setError('');
        }}
      >
        {register ? '로그인으로 돌아가기' : '회원가입'}
      </button>
    </section>
  );
}
