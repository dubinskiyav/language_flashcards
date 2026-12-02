import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';

import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';
import { PasswordField } from '../components/PasswordField';

export function RegisterPage() {
  const { status, register } = useAuth();
  const [loginValue, setLoginValue] = useState('');
  const [email, setEmail] = useState('');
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
        email: email.trim(),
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
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            maxLength={254}
            placeholder="student@example.com"
            required
          />
          <small className="hint">Уникальный, другим студентам не показывается</small>
        </label>
        <PasswordField
          label="Пароль"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={8}
          hint="Не короче 8 символов"
        />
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
