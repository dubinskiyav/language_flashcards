import { useState } from 'react';
import type { FormEvent } from 'react';

import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';

export function ProfilePage() {
  const { student, saveNickname, changePassword } = useAuth();
  const [nickname, setNickname] = useState(student?.nickname ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  if (student === null) {
    return null;
  }

  const createdAt = new Date(student.createdAt).toLocaleString('ru-RU');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);

    try {
      const trimmed = nickname.trim();
      await saveNickname(trimmed.length === 0 ? null : trimmed);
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

    if (newPassword === currentPassword) {
      setPasswordError('Новый пароль совпадает с текущим');
      return;
    }

    setChangingPassword(true);

    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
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
          <label className="field">
            <span>Текущий пароль</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              maxLength={128}
              required
            />
          </label>
          <label className="field">
            <span>Новый пароль</span>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
          </label>
          <label className="field">
            <span>Повторите новый пароль</span>
            <input
              type="password"
              value={repeatPassword}
              onChange={(event) => setRepeatPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
          </label>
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
