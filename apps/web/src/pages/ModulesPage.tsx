import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { languageLabel, useLanguages } from '../api/languages';
import type { Language } from '../api/languages';
import { createModule, fetchModules } from '../api/modules';
import { moduleKeys } from '../api/queryKeys';
import type { CreateModuleRequest, Module } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ModuleDescription } from '../components/ModuleDescription';
import { useI18n } from '../i18n/I18nContext';
import { describeError } from '../utils/errors';

/**
 * Фильтр списка модулей запоминается в браузере (как флаг устройства в
 * мобильном приложении): после захода в модуль или в изучение и возврата,
 * а также после перезагрузки страницы набранный текст остаётся на месте.
 */
const MODULES_FILTER_STORAGE_KEY = 'languageFlashcards.modules.filter';

/** Длина совпадает с `maxLength` поля поиска. */
const MODULES_FILTER_MAX_LENGTH = 200;

/**
 * Копия фильтра в памяти вкладки: переходы внутри приложения (в модуль, в
 * изучение и обратно) перемонтируют страницу, а `localStorage` может быть
 * недоступен (приватный режим, встроенный браузер) — тогда фильтр всё равно
 * переживёт возврат. `null` — значение ещё не читали.
 */
let cachedFilter: string | null = null;

function readStoredFilter(): string {
  if (cachedFilter !== null) {
    return cachedFilter;
  }

  try {
    cachedFilter = (window.localStorage.getItem(MODULES_FILTER_STORAGE_KEY) ?? '').slice(
      0,
      MODULES_FILTER_MAX_LENGTH,
    );
  } catch {
    cachedFilter = '';
  }

  return cachedFilter;
}

function storeFilter(value: string): void {
  cachedFilter = value;

  try {
    window.localStorage.setItem(MODULES_FILTER_STORAGE_KEY, value);
  } catch {
    // Приватный режим или запрет storage: фильтр проживёт до перезагрузки.
  }
}

/** Модули текущего студента; создание — в раскрывающейся форме. */
export function ModulesPage() {
  const [filter, setFilter] = useState(readStoredFilter);
  const [creating, setCreating] = useState(false);

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { student } = useAuth();
  const { t, cardsCount, formatCompactDateTime } = useI18n();
  const languagesQuery = useLanguages();
  const modulesQuery = useQuery({ queryKey: moduleKeys.list(), queryFn: fetchModules });

  const createMutation = useMutation({
    mutationFn: (input: CreateModuleRequest) => createModule(input),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: moduleKeys.list() });
      navigate(`/modules/${created.id}`);
    },
  });

  const languages = languagesQuery.data ?? [];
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
        <h1>{t('modules.title')}</h1>
        <div className="page-header-actions">
          <label className="search-field">
            <input
              value={filter}
              onChange={(event) => {
                setFilter(event.target.value);
                storeFilter(event.target.value);
              }}
              placeholder={t('modules.searchPlaceholder')}
              aria-label={t('modules.searchPlaceholder')}
              maxLength={MODULES_FILTER_MAX_LENGTH}
            />
          </label>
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
          <Link className="button button-secondary" to="/library">
            {t('modules.library')}
          </Link>
        </div>
      </div>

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
                <Link
                  className={`module-card${progressComplete ? ' module-card-learned' : ''}`}
                  to={`/modules/${item.id}`}
                >
                  <span className="module-card-title">{item.title}</span>
                  {item.description !== null && (
                    <ModuleDescription text={item.description} />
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

