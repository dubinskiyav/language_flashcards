import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { ApiError } from '../api/http';
import { fetchModule, updateModule } from '../api/modules';
import { moduleKeys } from '../api/queryKeys';
import type { Module, UpdateModuleRequest } from '../api/types';
import { describeError } from '../utils/errors';

/** Редактирование модуля: название, описание, доступ для других студентов. */
export function ModuleEditPage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>();
  const moduleQuery = useQuery({
    queryKey: moduleKeys.detail(moduleId),
    queryFn: () => fetchModule(moduleId),
    enabled: moduleId !== '',
  });

  if (moduleQuery.isPending) {
    return <p className="muted">Загружаем модуль…</p>;
  }

  if (moduleQuery.isError || moduleQuery.data === undefined) {
    const notFound = moduleQuery.error instanceof ApiError && moduleQuery.error.status === 404;

    return (
      <section className="page">
        <h1>Редактирование модуля</h1>
        <p className="form-error" role="alert">
          {notFound
            ? 'Модуль не найден или недоступен'
            : describeError(moduleQuery.error, 'Не удалось загрузить модуль')}
        </p>
        <p>
          <Link to="/">← Ко всем модулям</Link>
        </p>
      </section>
    );
  }

  const flashcardModule = moduleQuery.data;

  if (!flashcardModule.isOwner) {
    return (
      <section className="page">
        <h1>Редактирование модуля</h1>
        <p className="muted">Редактировать модуль может только его автор.</p>
        <p>
          <Link to={`/modules/${flashcardModule.id}`}>← К модулю</Link>
        </p>
      </section>
    );
  }

  return (
    <section className="page page-narrow">
      <p className="breadcrumbs">
        <Link to={`/modules/${flashcardModule.id}`}>← К модулю</Link>
      </p>
      <h1>Редактирование модуля</h1>
      <EditModuleForm module={flashcardModule} />
    </section>
  );
}

function EditModuleForm({ module }: { module: Module }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [title, setTitle] = useState(module.title);
  const [description, setDescription] = useState(module.description ?? '');
  const [isPublic, setIsPublic] = useState(module.isPublic);

  const updateMutation = useMutation({
    mutationFn: (input: UpdateModuleRequest) => updateModule(module.id, input),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: moduleKeys.detail(module.id) }),
        queryClient.invalidateQueries({ queryKey: moduleKeys.list() }),
      ]);
      navigate(`/modules/${updated.id}`);
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (trimmedTitle.length === 0) {
      return;
    }

    updateMutation.mutate({
      title: trimmedTitle,
      description: trimmedDescription.length === 0 ? null : trimmedDescription,
      isPublic,
    });
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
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
          rows={4}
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
      {updateMutation.isError && (
        <p className="form-error" role="alert">
          {describeError(updateMutation.error, 'Не удалось сохранить модуль')}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="button" disabled={updateMutation.isPending}>
          {updateMutation.isPending ? 'Сохраняем…' : 'Сохранить'}
        </button>
        <Link className="link-button" to={`/modules/${module.id}`}>
          Отмена
        </Link>
      </div>
    </form>
  );
}
