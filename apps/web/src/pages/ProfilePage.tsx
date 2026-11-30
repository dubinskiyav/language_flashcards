import { useState } from 'react';
import type { FormEvent } from 'react';

import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';

export function ProfilePage() {
  const { student, saveNickname } = useAuth();
  const [nickname, setNickname] = useState(student?.nickname ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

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
    </section>
  );
}
