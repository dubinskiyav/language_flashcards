import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';

import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';
import { PasswordField } from '../components/PasswordField';
import { useI18n } from '../i18n/I18nContext';
import { formatAuthLogEntry, recentSessionDiagnostics } from '../utils/authLog';

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const { status, login } = useAuth();
  const { t } = useI18n();
  const location = useLocation();
  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as LocationState | null)?.from ?? '/';
  // Почему пользователь оказался здесь: на телефоне консоль не открыть,
  // поэтому недавние события сессии показываем прямо на форме.
  const sessionDiagnostics = useMemo(() => recentSessionDiagnostics(), []);

  if (status === 'authenticated') {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await login({ login: loginValue.trim(), password });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t('login.error'));
      setSubmitting(false);
    }
  }

  return (
    <section className="page page-narrow">
      <h1>{t('login.title')}</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span>{t('login.login')}</span>
          <input
            value={loginValue}
            onChange={(event) => setLoginValue(event.target.value)}
            autoComplete="username"
            maxLength={254}
            required
            autoFocus
          />
        </label>
        <PasswordField
          label={t('login.password')}
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        {error !== null && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button" disabled={submitting}>
          {submitting ? t('login.submitting') : t('login.submit')}
        </button>
      </form>
      {sessionDiagnostics.length > 0 && (
        <details className="session-diagnostics">
          <summary>{t('login.diagnostics')}</summary>
          <p>{t('login.diagnosticsHint')}</p>
          <ul>
            {sessionDiagnostics.map((entry) => (
              <li key={`${entry.at}-${entry.event}`}>
                <code>{formatAuthLogEntry(entry)}</code>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="muted">
        {t('login.noAccount')} <Link to="/register">{t('login.registerLink')}</Link>
      </p>
    </section>
  );
}
