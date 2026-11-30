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
          <PasswordField
            label="Новый пароль"
            value={newPassword}
            onChange={setNewPassword}
            autoComplete="new-password"
          />
          <PasswordField
            label="Повторите новый пароль"
            value={repeatPassword}
            onChange={setRepeatPassword}
            autoComplete="new-password"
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

interface PasswordFieldProps {
  label: string;
  value: string;
  autoComplete: string;
  onChange: (value: string) => void;
}

/** Поле пароля с кнопкой «показать/скрыть». */
function PasswordField({ label, value, autoComplete, onChange }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible ? 'Скрыть пароль' : 'Показать пароль';

  return (
    <label className="field">
      <span>{label}</span>
      <div className="password-field">
        <input
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          minLength={8}
          maxLength={128}
          required
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={toggleLabel}
          title={toggleLabel}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
    </label>
  );
}

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 5.6A10.9 10.9 0 0 1 12 5.5c6.5 0 10 6.5 10 6.5a18 18 0 0 1-2.4 3.2" />
      <path d="M6.2 6.7A17.6 17.6 0 0 0 2 12s3.5 6.5 10 6.5a10.4 10.4 0 0 0 4-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
