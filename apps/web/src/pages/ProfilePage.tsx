import { useState } from 'react';
import type { FormEvent } from 'react';

import { ApiError } from '../api/http';
import { resendMyEmailVerification } from '../api/students';
import { useAuth } from '../auth/AuthContext';
import { PasswordField } from '../components/PasswordField';

export function ProfilePage() {
  const { student, saveProfile, reloadStudent, changePassword } = useAuth();
  const [nickname, setNickname] = useState(student?.nickname ?? '');
  const [email, setEmail] = useState(student?.email ?? '');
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

  const createdAt = new Date(student.createdAt).toLocaleString('ru-RU');

  async function handleResend() {
    setResendError(null);
    setResendMessage(null);
    setResending(true);

    try {
      await resendMyEmailVerification();
      setResendMessage('Письмо отправлено. Проверьте почту.');
      // На случай, если адрес подтвердили в другой вкладке, — перечитываем профиль.
      void reloadStudent().catch(() => {
        // Не критично: статус обновится при следующей загрузке страницы.
      });
    } catch (caught) {
      setResendError(
        caught instanceof ApiError ? caught.message : 'Не удалось отправить письмо',
      );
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
      setError('Email обязателен');
      return;
    }

    setSaving(true);

    try {
      await saveProfile({
        email: trimmedEmail,
        nickname: trimmedNickname.length === 0 ? null : trimmedNickname,
      });
      setEmail(trimmedEmail);
      setSaved(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Не удалось сохранить');
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);

    if (newPassword.length < 8) {
      setPasswordError('Новый пароль должен быть не короче 8 символов');
      return;
    }

    if (newPassword !== repeatPassword) {
      setPasswordError('Новый пароль и его повтор не совпадают');
      return;
    }

    setChangingPassword(true);

    try {
      await changePassword({ newPassword });
      setNewPassword('');
      setRepeatPassword('');
      setPasswordSaved(true);
    } catch (caught) {
      setPasswordError(
        caught instanceof ApiError ? caught.message : 'Не удалось изменить пароль',
      );
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <section className="page page-narrow">
      <h1>Профиль</h1>

      {student.emailVerifiedAt === null ? (
        <div className="notice">
          <p>
            Адрес <strong>{student.email}</strong> не подтверждён. Мы отправили на него письмо
            со ссылкой — перейдите по ней, чтобы подтвердить.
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
            {resending ? 'Отправляем…' : 'Отправить письмо ещё раз'}
          </button>
        </div>
      ) : (
        <p className="muted">
          Email подтверждён {new Date(student.emailVerifiedAt).toLocaleString('ru-RU')}.
        </p>
      )}

      <dl className="details">
        <dt>Логин</dt>
        <dd>{student.login}</dd>
        <dt>ID</dt>
        <dd className="mono">{student.id}</dd>
        <dt>Создан</dt>
        <dd>{createdAt}</dd>
      </dl>

      <form className="form" onSubmit={handleSubmit}>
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
          <small className="hint">
            Уникальный, другим студентам не показывается. После смены адрес нужно подтвердить
            заново.
          </small>
        </label>
        <label className="field">
          <span>Ник</span>
          <input
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={64}
            placeholder="Пусто — ник не задан"
          />
        </label>
        {error !== null && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {saved && <p className="form-success">Сохранено</p>}
        <button type="submit" className="button" disabled={saving}>
          {saving ? 'Сохраняем…' : 'Сохранить'}
        </button>
      </form>

      <div className="form-section">
        <h2>Смена пароля</h2>
        <form className="form" onSubmit={handlePasswordSubmit}>
          <PasswordField
            label="Новый пароль"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
            minLength={8}
          />
          <PasswordField
            label="Повторите новый пароль"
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
          {passwordSaved && (
            <p className="form-success">Пароль изменён. Остальные устройства вышли из аккаунта.</p>
          )}
          <button type="submit" className="button" disabled={changingPassword}>
            {changingPassword ? 'Меняем…' : 'Изменить пароль'}
          </button>
        </form>
      </div>
    </section>
  );
}
