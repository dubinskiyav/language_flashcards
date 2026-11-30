import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';

import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';

export function RegisterPage() {
  const { status, register } = useAuth();
  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated') {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const trimmedNickname = nickname.trim();
      await register({
        login: loginValue.trim(),
        password,
        nickname: trimmedNickname.length === 0 ? null : trimmedNickname,
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Не удалось зарегистрироваться');
      setSubmitting(false);
    }
  }

  return (
    <section className="page page-narrow">
      <h1>Регистрация</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span>Логин</span>
          <input
            value={loginValue}
            onChange={(event) => setLoginValue(event.target.value)}
            autoComplete="username"
            minLength={3}
            maxLength={64}
            pattern="[A-Za-z0-9_.\-]+"
            title="Латиница, цифры, _, . и -"
            required
            autoFocus
          />
          <small className="hint">От 3 до 64 символов: латиница, цифры, _ . -</small>
        </label>
        <label className="field">
          <span>Пароль</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
          />
          <small className="hint">Не короче 8 символов</small>
        </label>
        <label className="field">
          <span>Ник (необязательно)</span>
          <input
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={64}
            placeholder="Как к вам обращаться"
          />
        </label>
        {error !== null && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button" disabled={submitting}>
          {submitting ? 'Создаём…' : 'Создать аккаунт'}
        </button>
      </form>
      <p className="muted">
        Уже есть аккаунт? <Link to="/login">Войти</Link>
      </p>
    </section>
  );
}
