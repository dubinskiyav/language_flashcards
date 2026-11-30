import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { createModule, fetchModules } from '../api/modules';
import { moduleKeys } from '../api/queryKeys';
import type { CreateModuleRequest } from '../api/types';
import { describeError } from '../utils/errors';
import { cardsCountLabel } from '../utils/plural';

/** Свои и публичные модули; создание — в раскрывающейся форме. */
export function ModulesPage() {
  const [filter, setFilter] = useState('');
  const [creating, setCreating] = useState(false);

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const modulesQuery = useQuery({ queryKey: moduleKeys.list(), queryFn: fetchModules });

  const createMutation = useMutation({
    mutationFn: (input: CreateModuleRequest) => createModule(input),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: moduleKeys.list() });
      navigate(`/modules/${created.id}`);
    },
  });

  const modules = modulesQuery.data ?? [];
  const query = filter.trim().toLowerCase();
  const visible =
    query.length === 0
      ? modules
      : modules.filter(
          (item) =>
            item.title.toLowerCase().includes(query) ||
            (item.description ?? '').toLowerCase().includes(query),
        );

  return (
    <section className="page">
      <div className="page-header">
        <h1>Модули</h1>
        <button
          type="button"
          className="button"
          onClick={() => {
            createMutation.reset();
            setCreating((current) => !current);
          }}
        >
          {creating ? 'Отмена' : 'Новый модуль'}
        </button>
      </div>

      {creating && (
        <CreateModuleForm
          pending={createMutation.isPending}
          error={createMutation.error}
          onCreate={(input) => createMutation.mutate(input)}
        />
      )}

      <label className="field search-field">
        <span>Поиск</span>
        <input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Название или описание"
          maxLength={200}
        />
      </label>

      {modulesQuery.isPending && <p className="muted">Загружаем модули…</p>}

      {modulesQuery.isError && (
        <p className="form-error" role="alert">
          {describeError(modulesQuery.error, 'Не удалось загрузить модули')}
        </p>
      )}

      {modulesQuery.isSuccess && modules.length === 0 && (
        <p className="muted">
          Модулей пока нет. Создайте первый — в него можно будет добавлять карточки.
        </p>
      )}

      {modulesQuery.isSuccess && modules.length > 0 && visible.length === 0 && (
        <p className="muted">Ничего не найдено.</p>
      )}

      {visible.length > 0 && (
        <ul className="module-list">
          {visible.map((item) => (
            <li key={item.id}>
              <Link className="module-card" to={`/modules/${item.id}`}>
                <span className="module-card-title">{item.title}</span>
                {item.description !== null && (
                  <span className="module-card-description">{item.description}</span>
                )}
                <span className="module-card-meta">
                  <span className="badge">{cardsCountLabel(item.cardCount)}</span>
                  {item.isPublic && <span className="badge badge-public">публичный</span>}
                  {item.isOwner && <span className="badge badge-own">мой</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface CreateModuleFormProps {
  pending: boolean;
  error: Error | null;
  onCreate: (input: CreateModuleRequest) => void;
}

function CreateModuleForm({ pending, error, onCreate }: CreateModuleFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (trimmedTitle.length === 0) {
      return;
    }

    onCreate({
      title: trimmedTitle,
      description: trimmedDescription.length === 0 ? null : trimmedDescription,
      isPublic,
    });
  }

  return (
    <form className="form form-panel" onSubmit={handleSubmit}>
      <h2 className="form-panel-title">Новый модуль</h2>
      <label className="field">
        <span>Название</span>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
          required
          autoFocus
        />
      </label>
      <label className="field">
        <span>Описание</span>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={2000}
          rows={3}
          placeholder="Необязательно"
        />
      </label>
      <label className="field-checkbox">
        <input
          type="checkbox"
          checked={isPublic}
          onChange={(event) => setIsPublic(event.target.checked)}
        />
        <span>Доступен другим студентам</span>
      </label>
      {error !== null && (
        <p className="form-error" role="alert">
          {describeError(error, 'Не удалось создать модуль')}
        </p>
      )}
      <button type="submit" className="button" disabled={pending}>
        {pending ? 'Создаём…' : 'Создать модуль'}
      </button>
    </form>
  );
}

