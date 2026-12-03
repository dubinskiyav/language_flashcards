import { useState } from 'react';
import type { FormEvent } from 'react';

import { ApiError } from '../api/http';
import { useLanguages } from '../api/languages';
import { resendMyEmailVerification } from '../api/students';
import { useAuth } from '../auth/AuthContext';
import { PasswordField } from '../components/PasswordField';
import { useI18n } from '../i18n/I18nContext';
import { UI_LOCALES } from '../i18n/translations';
import type { UiLocale } from '../i18n/translations';

export function ProfilePage() {
  const { student, saveProfile, reloadStudent, changePassword } = useAuth();
  const { t, formatDate, setLocale } = useI18n();
  const languagesQuery = useLanguages();
  const [nickname, setNickname] = useState(student?.nickname ?? '');
  const [email, setEmail] = useState(student?.email ?? '');
  const [sourceLanguageCode, setSourceLanguageCode] = useState(
    student?.sourceLanguageCode ?? 'ru',
  );
  const [targetLanguageCode, setTargetLanguageCode] = useState(
    student?.targetLanguageCode ?? 'en',
  );
  const [uiLocale, setUiLocale] = useState<UiLocale>(
    student?.uiLocale === 'en' ? 'en' : 'ru',
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  if (student === null) {
    return null;
  }

  const languages =
    languagesQuery.data !== undefined && languagesQuery.data.length > 0
      ? languagesQuery.data
      : [
          {
            code: sourceLanguageCode,
            nameEn: sourceLanguageCode,
            nameNative: sourceLanguageCode,
            dir: 'ltr' as const,
          },
          {
            code: targetLanguageCode,
            nameEn: targetLanguageCode,
            nameNative: targetLanguageCode,
            dir: 'ltr' as const,
          },
        ];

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

  async function handleResend() {
    setResendError(null);
    setResendMessage(null);
    setResending(true);

    try {
      await resendMyEmailVerification();
      setResendMessage(t('profile.sent'));
      // На случай, если адрес подтвердили в другой вкладке, — перечитываем профиль.
      void reloadStudent().catch(() => {
        // Не критично: статус обновится при следующей загрузке страницы.
      });
    } catch (caught) {
      setResendError(caught instanceof ApiError ? caught.message : t('profile.resendError'));
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    const trimmedEmail = email.trim();
    const trimmedNickname = nickname.trim();

    if (trimmedEmail.length === 0) {
      setError(t('profile.emailRequired'));
      return;
    }

    setSaving(true);

    try {
      await saveProfile({
        email: trimmedEmail,
        nickname: trimmedNickname.length === 0 ? null : trimmedNickname,
        sourceLanguageCode,
        targetLanguageCode,
        uiLocale,
      });
      setLocale(uiLocale);
      setEmail(trimmedEmail);
      setSaved(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t('profile.saveError'));
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);

    if (newPassword.length < 8) {
      setPasswordError(t('profile.passwordShort'));
      return;
    }

    if (newPassword !== repeatPassword) {
      setPasswordError(t('profile.passwordMismatch'));
      return;
    }

    setChangingPassword(true);

    try {
      await changePassword({ newPassword });
      setNewPassword('');
      setRepeatPassword('');
      setPasswordSaved(true);
    } catch (caught) {
      setPasswordError(caught instanceof ApiError ? caught.message : t('profile.passwordError'));
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <section className="page page-narrow">
      <h1>{t('profile.title')}</h1>

      {student.emailVerifiedAt === null ? (
        <div className="notice">
          <p>
            {t('profile.emailNotVerifiedBefore')}
            <strong>{student.email}</strong>
            {t('profile.emailNotVerifiedAfter')}
          </p>
          {resendMessage !== null && <p className="form-success">{resendMessage}</p>}
          {resendError !== null && (
            <p className="form-error" role="alert">
              {resendError}
            </p>
          )}
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={handleResend}
            disabled={resending}
          >
            {resending ? t('profile.resending') : t('profile.resend')}
          </button>
        </div>
      ) : (
        <p className="muted">
          {t('profile.emailVerifiedAt', { date: formatDate(student.emailVerifiedAt) })}
        </p>
      )}

      <dl className="details">
        <dt>{t('profile.login')}</dt>
        <dd>{student.login}</dd>
        <dt>{t('profile.id')}</dt>
        <dd className="mono">{student.id}</dd>
        <dt>{t('profile.created')}</dt>
        <dd>{formatDate(student.createdAt)}</dd>
      </dl>

      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span>{t('profile.email')}</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            maxLength={254}
            placeholder="student@example.com"
            required
          />
          <small className="hint">{t('profile.emailHint')}</small>
        </label>
        <label className="field">
          <span>{t('profile.nickname')}</span>
          <input
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={64}
            placeholder={t('profile.nicknamePlaceholder')}
          />
        </label>

        <div className="form-section">
          <h2>{t('profile.languages')}</h2>
          <div className="field-row">
            <label className="field">
              <span>{t('profile.sourceLanguage')}</span>
              <select
                value={sourceLanguageCode}
                onChange={(event) => changeSource(event.target.value)}
              >
                {languages.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.nameNative} ({language.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t('profile.targetLanguage')}</span>
              <select
                value={targetLanguageCode}
                onChange={(event) => changeTarget(event.target.value)}
              >
                {languages.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.nameNative} ({language.code})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <small className="hint">{t('profile.languagesHint')}</small>
        </div>

        <label className="field">
          <span>{t('profile.uiLanguage')}</span>
          <select
            value={uiLocale}
            onChange={(event) => setUiLocale(event.target.value === 'en' ? 'en' : 'ru')}
          >
            {UI_LOCALES.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        {error !== null && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {saved && <p className="form-success">{t('profile.saved')}</p>}
        <button type="submit" className="button" disabled={saving}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </form>

      <div className="form-section">
        <h2>{t('profile.changePassword')}</h2>
        <form className="form" onSubmit={handlePasswordSubmit}>
          <PasswordField
            label={t('profile.newPassword')}
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            minLength={8}
          />
          <PasswordField
            label={t('profile.repeatPassword')}
            value={repeatPassword}
            onChange={setRepeatPassword}
            autoComplete="new-password"
            minLength={8}
          />
          {passwordError !== null && (
            <p className="form-error" role="alert">
              {passwordError}
            </p>
          )}
          {passwordSaved && <p className="form-success">{t('profile.passwordSaved')}</p>}
          <button type="submit" className="button" disabled={changingPassword}>
            {changingPassword ? t('profile.changingPassword') : t('profile.changePasswordButton')}
          </button>
        </form>
      </div>
    </section>
  );
}

