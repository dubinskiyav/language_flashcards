import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';

import { ApiError } from '../api/http';
import { useLanguages } from '../api/languages';
import type { Language } from '../api/languages';
import { useAuth } from '../auth/AuthContext';
import { PasswordField } from '../components/PasswordField';
import { useI18n } from '../i18n/I18nContext';

/** Пока справочник грузится, показываем хотя бы стандартную пару. */
const FALLBACK_LANGUAGES: Language[] = [
  { code: 'ru', nameEn: 'Russian', nameNative: 'Русский', dir: 'ltr' },
  { code: 'en', nameEn: 'English', nameNative: 'English', dir: 'ltr' },
];

export function RegisterPage() {
  const { status, register } = useAuth();
  const { t } = useI18n();
  const languagesQuery = useLanguages();
  const [loginValue, setLoginValue] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [sourceLanguageCode, setSourceLanguageCode] = useState('ru');
  const [targetLanguageCode, setTargetLanguageCode] = useState('en');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated') {
    return <Navigate to="/" replace />;
  }

  const languages =
    languagesQuery.data !== undefined && languagesQuery.data.length > 0
      ? languagesQuery.data
      : FALLBACK_LANGUAGES;

  function changeSource(next: string): void {
    if (next === targetLanguageCode) {
      setTargetLanguageCode(sourceLanguageCode);
    }

    setSourceLanguageCode(next);
  }

  function changeTarget(next: string): void {
    if (next === sourceLanguageCode) {
      setSourceLanguageCode(targetLanguageCode);
    }

    setTargetLanguageCode(next);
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
        sourceLanguageCode,
        targetLanguageCode,
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t('register.error'));
      setSubmitting(false);
    }
  }

  return (
    <section className="page page-narrow">
      <h1>{t('register.title')}</h1>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span>{t('register.login')}</span>
          <input
            value={loginValue}
            onChange={(event) => setLoginValue(event.target.value)}
            autoComplete="username"
            minLength={3}
            maxLength={64}
            pattern="[A-Za-z0-9_.\-]+"
            title={t('register.loginTitle')}
            required
            autoFocus
          />
          <small className="hint">{t('register.loginHint')}</small>
        </label>
        <label className="field">
          <span>{t('register.email')}</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            maxLength={254}
            placeholder="student@example.com"
            required
          />
          <small className="hint">{t('register.emailHint')}</small>
        </label>
        <PasswordField
          label={t('register.password')}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={8}
          hint={t('register.passwordHint')}
        />
        <label className="field">
          <span>{t('register.nickname')}</span>
          <input
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={64}
            placeholder={t('register.nicknamePlaceholder')}
          />
        </label>
        <div className="field-row">
          <label className="field">
            <span>{t('register.sourceLanguage')}</span>
            <select value={sourceLanguageCode} onChange={(event) => changeSource(event.target.value)}>
              {languages.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.nameNative} ({language.code})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('register.targetLanguage')}</span>
            <select value={targetLanguageCode} onChange={(event) => changeTarget(event.target.value)}>
              {languages.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.nameNative} ({language.code})
                </option>
              ))}
            </select>
          </label>
        </div>
        <small className="hint">{t('register.pairHint')}</small>
        {error !== null && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button" disabled={submitting}>
          {submitting ? t('register.submitting') : t('register.submit')}
        </button>
      </form>
      <p className="muted">
        {t('register.haveAccount')} <Link to="/login">{t('register.loginLink')}</Link>
      </p>
    </section>
  );
}
