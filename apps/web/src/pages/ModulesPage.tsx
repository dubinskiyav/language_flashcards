import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { languageLabel, useLanguages } from '../api/languages';
import type { Language } from '../api/languages';
import {
  copyLibraryModule,
  createModule,
  fetchLibraryModules,
  fetchModules,
} from '../api/modules';
import { moduleKeys } from '../api/queryKeys';
import type { CreateModuleRequest, Module } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Toast } from '../components/Toast';
import { useI18n } from '../i18n/I18nContext';
import { describeError } from '../utils/errors';

/** Модули текущего студента; создание — в раскрывающейся форме. */
export function ModulesPage() {
  const [filter, setFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  /** Текст тоста: успех или ошибка копирования из библиотеки. */
  const [toast, setToast] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { student } = useAuth();
  const { t, cardsCount, formatCompactDateTime } = useI18n();
  const languagesQuery = useLanguages();
  const modulesQuery = useQuery({ queryKey: moduleKeys.list(), queryFn: fetchModules });
  const libraryQuery = useQuery({
    queryKey: moduleKeys.library(),
    queryFn: fetchLibraryModules,
    // Библиотека загружается только когда панель открыта.
    enabled: libraryOpen,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateModuleRequest) => createModule(input),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: moduleKeys.list() });
      navigate(`/modules/${created.id}`);
    },
  });

  const copyMutation = useMutation({
    mutationFn: (moduleId: string) => copyLibraryModule(moduleId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: moduleKeys.list() });
      setToast(t('modules.copied'));
    },
    onError: (error) => setToast(describeError(error, t('modules.copyError'))),
  });

  const languages = languagesQuery.data ?? [];
  const modules = modulesQuery.data ?? [];
  const libraryModules = libraryQuery.data ?? [];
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
        <h1>{t('modules.title')}</h1>
        <div className="page-header-actions">
          <button
            type="button"
            className="button"
            onClick={() => {
              createMutation.reset();
              setCreating((current) => !current);
            }}
          >
            {creating ? t('common.cancel') : t('modules.new')}
          </button>
          <button
            type="button"
            className="button button-secondary"
            aria-expanded={libraryOpen}
            onClick={() => setLibraryOpen((current) => !current)}
          >
            {t('modules.library')}
          </button>
        </div>
      </div>

      {libraryOpen && (
        <section className="form-panel" aria-label={t('modules.libraryTitle')}>
          <h2 className="form-panel-title">{t('modules.libraryTitle')}</h2>
          <p className="muted">{t('modules.libraryHint')}</p>

          {libraryQuery.isPending && <p className="muted">{t('modules.libraryLoading')}</p>}

          {libraryQuery.isError && (
            <p className="form-error" role="alert">
              {describeError(libraryQuery.error, t('modules.libraryLoadError'))}
            </p>
          )}

          {libraryQuery.isSuccess && libraryModules.length === 0 && (
            <p className="muted">{t('modules.libraryEmpty')}</p>
          )}

          {libraryModules.length > 0 && (
            <ul className="module-list">
              {libraryModules.map((item) => {
                const copying =
                  copyMutation.isPending && copyMutation.variables === item.id;

                return (
                  <li className="module-list-item" key={item.id}>
                    <div className="module-card module-card-static">
                      <span className="module-card-title">{item.title}</span>
                      {item.description !== null && (
                        <span className="module-card-description">{item.description}</span>
                      )}
                      <span className="module-card-meta">
                        <span className="badge">{pairLabel(item, languages, t)}</span>
                        <span className="badge">{cardsCount(item.cardCount)}</span>
                      </span>
                    </div>
                    <button
                      type="button"
                      className="button module-study-button module-copy-button"
                      disabled={copying}
                      onClick={() => copyMutation.mutate(item.id)}
                    >
                      {copying ? t('modules.copying') : t('modules.copy')}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {creating && (
        <CreateModuleForm
          languages={languages}
          defaultSource={student?.sourceLanguageCode ?? 'ru'}
          defaultTarget={student?.targetLanguageCode ?? 'en'}
          pending={createMutation.isPending}
          error={createMutation.error}
          onCreate={(input) => createMutation.mutate(input)}
        />
      )}

      <label className="field search-field">
        <span>{t('modules.search')}</span>
        <input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder={t('modules.searchPlaceholder')}
          maxLength={200}
        />
      </label>

      {modulesQuery.isPending && <p className="muted">{t('modules.loading')}</p>}

      {modulesQuery.isError && (
        <p className="form-error" role="alert">
          {describeError(modulesQuery.error, t('modules.loadError'))}
        </p>
      )}

      {modulesQuery.isSuccess && modules.length === 0 && (
        <p className="muted">{t('modules.empty')}</p>
      )}

      {modulesQuery.isSuccess && modules.length > 0 && visible.length === 0 && (
        <p className="muted">{t('modules.notFound')}</p>
      )}

      {visible.length > 0 && (
        <ul className="module-list">
          {visible.map((item) => {
            // Полностью выучен — все карточки отмечены; иначе любой ответ
            // по модулю считается начатым (простого открытия недостаточно).
            const progressComplete =
              item.cardCount > 0 && item.learnedCardCount >= item.cardCount;

            return (
              <li className="module-list-item" key={item.id}>
                <Link className="module-card" to={`/modules/${item.id}`}>
                  <span className="module-card-title">{item.title}</span>
                  {item.description !== null && (
                    <span className="module-card-description">{item.description}</span>
                  )}
                  <span className="module-card-meta">
                    <span className="badge">{pairLabel(item, languages, t)}</span>
                    <span className="badge">{cardsCount(item.cardCount)}</span>
                  </span>
                </Link>
                <Link className="button module-study-button" to={`/modules/${item.id}/study`}>
                  <span>{t('modules.study')}</span>
                  {item.progressUpdatedAt !== null && (
                    <span
                      className={`module-progress ${
                        progressComplete
                          ? 'module-progress-complete'
                          : 'module-progress-partial'
                      }`}
                      title={t(
                        progressComplete
                          ? 'modules.progressComplete'
                          : 'modules.progressPartial',
                      )}
                    >
                      {formatCompactDateTime(item.progressUpdatedAt)}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {toast !== null && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </section>
  );
}

/** «Русский → English»: родные названия языков модуля. */
function pairLabel(
  module: Module,
  languages: readonly Language[],
  t: (key: 'module.pair', params: Record<string, string | number>) => string,
): string {
  return t('module.pair', {
    source: languageLabel(languages, module.sourceLanguageCode),
    target: languageLabel(languages, module.targetLanguageCode),
  });
}

interface CreateModuleFormProps {
  languages: readonly Language[];
  defaultSource: string;
  defaultTarget: string;
  pending: boolean;
  error: Error | null;
  onCreate: (input: CreateModuleRequest) => void;
}

function CreateModuleForm({
  languages,
  defaultSource,
  defaultTarget,
  pending,
  error,
  onCreate,
}: CreateModuleFormProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sourceLanguageCode, setSourceLanguageCode] = useState(defaultSource);
  const [targetLanguageCode, setTargetLanguageCode] = useState(defaultTarget);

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

    onCreate({
      title: trimmedTitle,
      description: trimmedDescription.length === 0 ? null : trimmedDescription,
      sourceLanguageCode,
      targetLanguageCode,
    });
  }

  return (
    <form className="form form-panel" onSubmit={handleSubmit}>
      <h2 className="form-panel-title">{t('modules.createTitle')}</h2>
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
          rows={3}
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
      {error !== null && (
        <p className="form-error" role="alert">
          {describeError(error, t('modules.createError'))}
        </p>
      )}
      <button type="submit" className="button" disabled={pending}>
        {pending ? t('modules.creating') : t('modules.create')}
      </button>
    </form>
  );
}

