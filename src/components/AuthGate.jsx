import { useState } from 'react';

export function AuthGate({ onGoogleLogin, onAdminLogin }) {
  const [mode, setMode] = useState('guest'); // 'guest' | 'admin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleClick = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await onGoogleLogin();
    } catch (err) {
      setErrorMsg(err.message || 'Google 로그인 중 오류가 발생했습니다.');
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await onAdminLogin(email.trim(), password);
    } catch (err) {
      setErrorMsg(err.message || '관리자 로그인에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-card">
      <div className="auth-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'guest'}
          onClick={() => {
            setMode('guest');
            setErrorMsg('');
          }}
        >
          게스트 로그인
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'admin'}
          onClick={() => {
            setMode('admin');
            setErrorMsg('');
          }}
        >
          관리자 로그인
        </button>
      </div>

      {errorMsg && <p className="auth-error">{errorMsg}</p>}

      {mode === 'guest' ? (
        <div className="guest-login-box">
          <p>Google 계정으로 빠르게 입장하세요.</p>
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleClick}
          >
            {submitting ? '이동 중...' : 'Google로 계속하기'}
          </button>
        </div>
      ) : (
        <form onSubmit={handleAdminSubmit} className="admin-login-form">
          <label>
            관리자 이메일
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
            />
          </label>

          <label>
            비밀번호
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호 입력"
            />
          </label>

          <button type="submit" disabled={submitting}>
            {submitting ? '확인 중...' : '관리자 로그인'}
          </button>
        </form>
      )}
    </div>
  );
}