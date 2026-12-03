import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { ApiError } from '../api/http';
import { useLanguages } from '../api/languages';
import type { Language } from '../api/languages';
import { fetchModule, updateModule } from '../api/modules';
import { moduleKeys } from '../api/queryKeys';
import type { Module, UpdateModuleRequest } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import { describeError } from '../utils/errors';

/** Редактирование модуля: название, описание и языковая пара. */
export function ModuleEditPage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>();
  const { t } = useI18n();
  const moduleQuery = useQuery({
    queryKey: moduleKeys.detail(moduleId),
    queryFn: () => fetchModule(moduleId),
    enabled: moduleId !== '',
  });

  if (moduleQuery.isPending) {
    return <p className="muted">{t('common.loadingModule')}</p>;
  }

  if (moduleQuery.isError || moduleQuery.data === undefined) {
    const notFound = moduleQuery.error instanceof ApiError && moduleQuery.error.status === 404;

    return (
      <section className="page">
        <h1>{t('moduleEdit.title')}</h1>
        <p className="form-error" role="alert">
          {notFound
            ? t('module.notFound')
            : describeError(moduleQuery.error, t('module.loadError'))}
        </p>
        <p>
          <Link to="/">{t('common.backToModules')}</Link>
        </p>
      </section>
    );
  }

  const flashcardModule = moduleQuery.data;

  if (!flashcardModule.isOwner) {
    return (
      <section className="page">
        <h1>{t('moduleEdit.title')}</h1>
        <p className="muted">{t('moduleEdit.onlyAuthor')}</p>
        <p>
          <Link to={`/modules/${flashcardModule.id}`}>{t('common.toModule')}</Link>
        </p>
      </section>
    );
  }

  return (
    <section className="page page-narrow">
      <p className="breadcrumbs">
        <Link to={`/modules/${flashcardModule.id}`}>{t('common.toModule')}</Link>
      </p>
      <h1>{t('moduleEdit.title')}</h1>
      <EditModuleForm module={flashcardModule} />
    </section>
  );
}

function EditModuleForm({ module }: { module: Module }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { t } = useI18n();
  const languagesQuery = useLanguages();
  const [title, setTitle] = useState(module.title);
  const [description, setDescription] = useState(module.description ?? '');
  const [sourceLanguageCode, setSourceLanguageCode] = useState(module.sourceLanguageCode);
  const [targetLanguageCode, setTargetLanguageCode] = useState(module.targetLanguageCode);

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

  const languages: readonly Language[] = languagesQuery.data ?? [
    {
      code: sourceLanguageCode,
      nameEn: sourceLanguageCode,
      nameNative: sourceLanguageCode,
      dir: 'ltr',
    },
    {
      code: targetLanguageCode,
      nameEn: targetLanguageCode,
      nameNative: targetLanguageCode,
      dir: 'ltr',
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
      sourceLanguageCode,
      targetLanguageCode,
    });
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="field">
        <span>{t('modules.name')}</span>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
          required
          autoFocus
        />
      </label>
      <label className="field">
        <span>{t('modules.description')}</span>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={2000}
          rows={4}
          placeholder={t('common.optional')}
        />
      </label>
      <div className="field-row">
        <label className="field">
          <span>{t('modules.sourceLanguage')}</span>
          <select value={sourceLanguageCode} onChange={(event) => changeSource(event.target.value)}>
            {languages.map((language) => (
              <option key={language.code} value={language.code}>
                {language.nameNative} ({language.code})
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('modules.targetLanguage')}</span>
          <select value={targetLanguageCode} onChange={(event) => changeTarget(event.target.value)}>
            {languages.map((language) => (
              <option key={language.code} value={language.code}>
                {language.nameNative} ({language.code})
              </option>
            ))}
          </select>
        </label>
      </div>
      {updateMutation.isError && (
        <p className="form-error" role="alert">
          {describeError(updateMutation.error, t('moduleEdit.saveError'))}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="button" disabled={updateMutation.isPending}>
          {updateMutation.isPending ? t('common.saving') : t('common.save')}
        </button>
        <Link className="link-button" to={`/modules/${module.id}`}>
          {t('common.cancel')}
        </Link>
      </div>
    </form>
  );
}

