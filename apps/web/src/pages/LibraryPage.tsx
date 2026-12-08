import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { languageLabel, useLanguages } from '../api/languages';
import { copyLibraryModule, fetchLibraryModules, fetchModules } from '../api/modules';
import { moduleKeys } from '../api/queryKeys';
import { ModuleDescription } from '../components/ModuleDescription';
import { Toast } from '../components/Toast';
import { useI18n } from '../i18n/I18nContext';
import { describeError } from '../utils/errors';

/**
 * Библиотека общих модулей: только просмотр и копирование себе.
 * Открыть чужой модуль нельзя — после копирования он появится в «Модулях».
 */
export function LibraryPage() {
  /** Текст тоста: успех или ошибка копирования. */
  const [toast, setToast] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const { t, cardsCount } = useI18n();
  const languagesQuery = useLanguages();
  const libraryQuery = useQuery({
    queryKey: moduleKeys.library(),
    queryFn: fetchLibraryModules,
  });
  // Свои модули нужны только для подсветки: название библиотечного модуля
  // уже есть у пользователя (например, после копирования).
  const ownModulesQuery = useQuery({
    queryKey: moduleKeys.list(),
    queryFn: fetchModules,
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
  const libraryModules = libraryQuery.data ?? [];
  // Сравниваем только по названию: регистр и лишние пробелы не важны.
  const ownTitles = useMemo(
    () =>
      new Set(
        (ownModulesQuery.data ?? []).map((item) => item.title.trim().toLowerCase()),
      ),
    [ownModulesQuery.data],
  );

  return (
    <section className="page">
      <p className="breadcrumbs">
        <Link to="/">{t('common.backToModules')}</Link>
      </p>

      <div className="page-header">
        <h1>{t('modules.libraryTitle')}</h1>
      </div>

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
            const copying = copyMutation.isPending && copyMutation.variables === item.id;
            const alreadyOwned = ownTitles.has(item.title.trim().toLowerCase());

            return (
              <li className="module-list-item" key={item.id}>
                <div
                  className={`module-card module-card-static${
                    alreadyOwned ? ' module-card-owned' : ''
                  }`}
                >
                  <span className="module-card-title">{item.title}</span>
                  {item.description !== null && (
                    <ModuleDescription text={item.description} />
                  )}
                  <span className="module-card-meta">
                    <span className="badge">
                      {t('module.pair', {
                        source: languageLabel(languages, item.sourceLanguageCode),
                        target: languageLabel(languages, item.targetLanguageCode),
                      })}
                    </span>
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

      {toast !== null && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </section>
  );
}
