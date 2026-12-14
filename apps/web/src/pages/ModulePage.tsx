import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { createCard, deleteCard, duplicateCard, fetchCards, updateCard } from '../api/cards';
import { ApiError } from '../api/http';
import { languageLabel, useLanguages } from '../api/languages';
import type { Language } from '../api/languages';
import { deleteModule, fetchModule, splitModule } from '../api/modules';
import { fetchModuleProgress } from '../api/progress';
import { moduleKeys } from '../api/queryKeys';
import { translateText, TranslateTimeoutError } from '../api/translate';
import type { Card, CreateCardRequest, Module, UpdateCardRequest } from '../api/types';
import { DictationButton } from '../components/DictationButton';
import { CardImage } from '../components/CardImage';
import { CardImageField, useCardImage } from '../components/CardImageField';
import { SpeechButton } from '../components/SpeechButton';
import { Toast } from '../components/Toast';
import { useI18n } from '../i18n/I18nContext';
import { stopDictation } from '../speech/dictation';
import { describeError } from '../utils/errors';

type TranslateDirection = 'source' | 'target';

/** Подпись поля: родное название языка модуля, иначе общая подпись. */
function fieldLabel(
  languages: readonly Language[],
  code: string,
  fallback: string,
): string {
  return languages.some((language) => language.code === code)
    ? languageLabel(languages, code)
    : fallback;
}

/** Модуль с карточками; автор может добавлять, менять и удалять их прямо здесь. */
export function ModulePage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { t, cardsCount } = useI18n();
  const languagesQuery = useLanguages();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftSource, setDraftSource] = useState('');
  const [draftTarget, setDraftTarget] = useState('');
  /** Изображение редактируемой карточки: `null` — без изображения. */
  const [draftFileId, setDraftFileId] = useState<string | null>(null);
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null);
  const [confirmingModuleDelete, setConfirmingModuleDelete] = useState(false);
  /** Открыта форма разделения модуля: в поле — сколько карточек оставить. */
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitCount, setSplitCount] = useState('1');
  /** Второй модуль после разделения — со ссылкой, чтобы не искать его в списке. */
  const [splitResult, setSplitResult] = useState<Module | null>(null);

  const editImage = useCardImage(draftFileId, setDraftFileId);

  const enabled = moduleId !== '';
  const moduleQuery = useQuery({
    queryKey: moduleKeys.detail(moduleId),
    queryFn: () => fetchModule(moduleId),
    enabled,
  });
  const cardsQuery = useQuery({
    queryKey: moduleKeys.cards(moduleId),
    queryFn: () => fetchCards(moduleId),
    enabled,
  });
  /**
   * Прогресс нужен, чтобы подсветить выученные карточки в списке. Сервер
   * отдаёт прогресс только по своим модулям, поэтому чужой модуль его не
   * запрашивает — карточки остаются без подсветки.
   */
  const progressQuery = useQuery({
    queryKey: moduleKeys.progress(moduleId),
    queryFn: () => fetchModuleProgress(moduleId),
    enabled: enabled && moduleQuery.data?.isOwner === true,
    staleTime: 0,
    retry: false,
  });

  async function refreshAfterCardChange(): Promise<void> {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: moduleKeys.cards(moduleId) }),
      queryClient.invalidateQueries({ queryKey: moduleKeys.detail(moduleId) }),
      queryClient.invalidateQueries({ queryKey: moduleKeys.list() }),
    ]);
  }

  const addMutation = useMutation({
    mutationFn: (input: CreateCardRequest) => createCard(moduleId, input),
    onSuccess: refreshAfterCardChange,
  });

  const editMutation = useMutation({
    mutationFn: ({ cardId, input }: { cardId: string; input: UpdateCardRequest }) =>
      updateCard(cardId, input),
    onSuccess: async () => {
      setEditingId(null);
      await refreshAfterCardChange();
    },
  });

  const cardDeleteMutation = useMutation({
    mutationFn: (cardId: string) => deleteCard(cardId),
    onSuccess: async () => {
      setDeletingCardId(null);
      await refreshAfterCardChange();
    },
  });

  const cardDuplicateMutation = useMutation({
    mutationFn: (cardId: string) => duplicateCard(cardId),
    onSuccess: refreshAfterCardChange,
  });

  const splitMutation = useMutation({
    mutationFn: (keepCount: number) => splitModule(moduleId, keepCount),
    onSuccess: async (created) => {
      setSplitOpen(false);
      setSplitResult(created);
      await refreshAfterCardChange();
    },
  });

  const moduleDeleteMutation = useMutation({
    mutationFn: () => deleteModule(moduleId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: moduleKeys.list() });
      navigate('/', { replace: true });
    },
  });

  if (moduleQuery.isPending) {
    return <p className="muted">{t('common.loadingModule')}</p>;
  }

  if (moduleQuery.isError || moduleQuery.data === undefined) {
    const notFound = moduleQuery.error instanceof ApiError && moduleQuery.error.status === 404;

    return (
      <section className="page">
        <h1>{t('module.title')}</h1>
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
  const cards = cardsQuery.data ?? [];
  const isOwner = flashcardModule.isOwner;
  /** Выученные текущим студентом карточки — их строки подсвечиваем светлым зелёным. */
  const learnedCardIds = new Set(
    (progressQuery.data?.cards ?? [])
      .filter((item) => item.isLearned)
      .map((item) => item.cardId),
  );
  const languages = languagesQuery.data ?? [];
  const sourceLabel = fieldLabel(
    languages,
    flashcardModule.sourceLanguageCode,
    t('card.sourceField'),
  );
  const targetLabel = fieldLabel(
    languages,
    flashcardModule.targetLanguageCode,
    t('card.targetField'),
  );
  /** Карточек в модуле: свежий список точнее счётчика из шапки. */
  const totalCards = cards.length > 0 ? cards.length : flashcardModule.cardCount;
  /** Больше этого оставить нельзя: второй модуль остался бы пустым. */
  const maxSplitCount = Math.max(totalCards - 1, 1);
  const splitCountNumber = Number(splitCount);
  const splitCountValid =
    Number.isInteger(splitCountNumber) &&
    splitCountNumber >= 1 &&
    splitCountNumber <= maxSplitCount;

  /** По умолчанию граница — посередине: в первой части на одну карточку больше. */
  function openSplit() {
    splitMutation.reset();
    setSplitCount(String(Math.max(1, Math.ceil(totalCards / 2))));
    setSplitOpen(true);
  }

  function closeSplit() {
    splitMutation.reset();
    setSplitOpen(false);
  }

  function handleSplitSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!splitCountValid || splitMutation.isPending) {
      return;
    }

    splitMutation.mutate(splitCountNumber);
  }

  function startEditing(card: Card) {
    editMutation.reset();
    editImage.reset();
    setEditingId(card.id);
    setDraftSource(card.termSource);
    setDraftTarget(card.termTarget);
    setDraftFileId(card.fileId);
  }

  function cancelEditing() {
    editMutation.reset();
    editImage.reset();
    setEditingId(null);
  }

  /** Дублируется именно эта карточка — кнопка показывает ожидание. */
  function isDuplicating(card: Card): boolean {
    return cardDuplicateMutation.isPending && cardDuplicateMutation.variables === card.id;
  }

  function handleEditSubmit(event: FormEvent<HTMLFormElement>, card: Card) {
    event.preventDefault();

    const termSource = draftSource.trim();
    const termTarget = draftTarget.trim();

    if (termSource.length === 0 || termTarget.length === 0) {
      return;
    }

    // Изображение сравниваем тоже: замена или удаление картинки — это тоже
    // изменение карточки, даже если термины остались прежними.
    if (
      termSource === card.termSource &&
      termTarget === card.termTarget &&
      draftFileId === card.fileId
    ) {
      cancelEditing();
      return;
    }

    // `fileId` отправляем всегда: сервер удалит старые байты при замене и
    // снимет изображение при `null`.
    editMutation.mutate({
      cardId: card.id,
      input: { termSource, termTarget, fileId: draftFileId },
    });
  }

  return (
    <section className="page">
      <p className="breadcrumbs">
        <Link to="/">{t('common.backToModules')}</Link>
      </p>

      <div className="page-header">
        <h1>{flashcardModule.title}</h1>
        {isOwner && (
          <Link className="button button-secondary" to={`/modules/${flashcardModule.id}/edit`}>
            {t('module.edit')}
          </Link>
        )}
      </div>

      {splitResult !== null && (
        <p className="split-result">
          {t('module.splitDone', { title: splitResult.title })}{' '}
          <Link to={`/modules/${splitResult.id}`}>{t('module.splitOpen')}</Link>
        </p>
      )}

      <p className="module-meta">
        <span className="badge">
          {t('module.pair', { source: sourceLabel, target: targetLabel })}
        </span>
        <span className="badge">{cardsCount(flashcardModule.cardCount)}</span>
        {!isOwner && <span className="badge">{t('module.readOnly')}</span>}
      </p>

      {flashcardModule.description !== null && (
        <p className="module-description">{flashcardModule.description}</p>
      )}

      {cardsQuery.isPending && <p className="muted">{t('module.cardsLoading')}</p>}

      {cardsQuery.isError && (
        <p className="form-error" role="alert">
          {describeError(cardsQuery.error, t('module.cardsLoadError'))}
        </p>
      )}

      {cardsQuery.isSuccess && cards.length === 0 && (
        <p className="muted">{isOwner ? t('module.emptyOwner') : t('module.emptyOther')}</p>
      )}

      {cards.length > 0 && (
        <ol className="card-list">
          {cards.map((card) => (
            <li
              className={`card-row${learnedCardIds.has(card.id) ? ' card-row-learned' : ''}`}
              key={card.id}
            >
              <span className="card-position">{card.position + 1}</span>
              {editingId === card.id ? (
                <form className="card-row-form" onSubmit={(event) => handleEditSubmit(event, card)}>
                  <textarea
                    value={draftSource}
                    onChange={(event) => setDraftSource(event.target.value)}
                    onPaste={editImage.handlePaste}
                    rows={2}
                    aria-label={sourceLabel}
                    autoFocus
                    required
                  />
                  <textarea
                    value={draftTarget}
                    onChange={(event) => setDraftTarget(event.target.value)}
                    onPaste={editImage.handlePaste}
                    rows={2}
                    aria-label={targetLabel}
                    required
                  />
                  <CardImageField
                    image={editImage}
                    disabled={editMutation.isPending}
                    alt={t('card.imageAlt')}
                  />
                  <span className="card-row-actions">
                    <button
                      type="submit"
                      className="button button-small"
                      disabled={editMutation.isPending || editImage.uploading}
                    >
                      {editMutation.isPending ? t('common.saving') : t('common.save')}
                    </button>
                    <button type="button" className="link-button" onClick={cancelEditing}>
                      {t('common.cancel')}
                    </button>
                  </span>
                  {editMutation.isError && (
                    <p className="form-error card-row-error" role="alert">
                      {describeError(editMutation.error, t('module.cardSaveError'))}
                    </p>
                  )}
                </form>
              ) : (
                <>
                  <span className="card-body">
                    {card.fileId !== null && (
                      <CardImage
                        fileId={card.fileId}
                        alt={t('card.imageAlt')}
                        className="card-thumb"
                      />
                    )}
                    <span className="card-terms">
                      <span className="card-term-wrap">
                        <span className="card-term">{card.termSource}</span>
                        <SpeechButton
                          speechKey={`card:${card.id}:source`}
                          text={card.termSource}
                          languageCode={flashcardModule.sourceLanguageCode}
                        />
                      </span>
                      <span className="card-arrow" aria-hidden="true">
                        →
                      </span>
                      <span className="card-term-wrap">
                        <span className="card-term">{card.termTarget}</span>
                        <SpeechButton
                          speechKey={`card:${card.id}:target`}
                          text={card.termTarget}
                          languageCode={flashcardModule.targetLanguageCode}
                        />
                      </span>
                    </span>
                  </span>

                  {isOwner && (
                    <span className="card-row-actions">
                      {deletingCardId === card.id ? (
                        <>
                          <span className="muted">{t('card.deleteConfirm')}</span>
                          <button
                            type="button"
                            className="link-button link-danger"
                            onClick={() => cardDeleteMutation.mutate(card.id)}
                            disabled={cardDeleteMutation.isPending}
                          >
                            {cardDeleteMutation.isPending ? t('common.deleting') : t('common.yes')}
                          </button>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => setDeletingCardId(null)}
                          >
                            {t('common.no')}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => startEditing(card)}
                          >
                            {t('module.edit')}
                          </button>
                          <button
                            type="button"
                            className="link-button link-danger"
                            onClick={() => setDeletingCardId(card.id)}
                          >
                            {t('common.delete')}
                          </button>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => cardDuplicateMutation.mutate(card.id)}
                            disabled={isDuplicating(card)}
                          >
                            {isDuplicating(card) ? t('card.duplicating') : t('card.duplicate')}
                          </button>
                        </>
                      )}
                    </span>
                  )}
                </>
              )}
            </li>
          ))}
        </ol>
      )}

      {cardDeleteMutation.isError && (
        <p className="form-error" role="alert">
          {describeError(cardDeleteMutation.error, t('module.cardDeleteError'))}
        </p>
      )}

      {cardDuplicateMutation.isError && (
        <p className="form-error" role="alert">
          {describeError(cardDuplicateMutation.error, t('card.duplicateError'))}
        </p>
      )}

      {isOwner && (
        <div className="form-panel">
          <AddCardForm
            sourceLanguageCode={flashcardModule.sourceLanguageCode}
            targetLanguageCode={flashcardModule.targetLanguageCode}
            sourceLabel={sourceLabel}
            targetLabel={targetLabel}
            pending={addMutation.isPending}
            error={addMutation.error}
            onAdd={async (input) => {
              await addMutation.mutateAsync(input);
            }}
          />
        </div>
      )}

      {isOwner && (
        <div className="form-section">
          <h2>{t('module.actionsSection')}</h2>
          <div className="module-actions">
            {moduleDeleteMutation.isError && (
              <p className="form-error" role="alert">
                {describeError(moduleDeleteMutation.error, t('module.deleteError'))}
              </p>
            )}
            {confirmingModuleDelete ? (
              <p className="delete-confirm">
                <span>{t('module.deleteConfirm')}</span>
                <button
                  type="button"
                  className="link-button link-danger"
                  onClick={() => moduleDeleteMutation.mutate()}
                  disabled={moduleDeleteMutation.isPending}
                >
                  {moduleDeleteMutation.isPending ? t('common.deleting') : t('module.deleteYes')}
                </button>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setConfirmingModuleDelete(false)}
                >
                  {t('common.cancel')}
                </button>
              </p>
            ) : (
              <button
                type="button"
                className="button button-danger"
                onClick={() => setConfirmingModuleDelete(true)}
              >
                {t('module.delete')}
              </button>
            )}
            {splitOpen ? (
              <form className="split-form" onSubmit={handleSplitSubmit}>
                <label className="field">
                  <span className="field-label">{t('module.splitCount')}</span>
                  <input
                    type="number"
                    min={1}
                    max={maxSplitCount}
                    step={1}
                    value={splitCount}
                    onChange={(event) => setSplitCount(event.target.value)}
                    disabled={splitMutation.isPending}
                    autoFocus
                    required
                  />
                </label>
                <span className="muted">{t('module.splitHint', { max: String(maxSplitCount) })}</span>
                <span className="form-actions">
                  <button
                    type="submit"
                    className="button button-small"
                    disabled={splitMutation.isPending || !splitCountValid}
                  >
                    {splitMutation.isPending ? t('module.splitting') : t('module.splitConfirm')}
                  </button>
                  <button
                    type="button"
                    className="link-button"
                    onClick={closeSplit}
                    disabled={splitMutation.isPending}
                  >
                    {t('common.cancel')}
                  </button>
                </span>
                {splitMutation.isError && (
                  <p className="form-error" role="alert">
                    {describeError(splitMutation.error, t('module.splitError'))}
                  </p>
                )}
              </form>
            ) : (
              <button
                type="button"
                className="button button-secondary"
                onClick={openSplit}
                disabled={totalCards < 2}
              >
                {t('module.split')}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Вставляет распознанный текст в текущее значение поля, не затирая набранное:
 * текст попадает на место выделения, а по краям добавляются пробелы, чтобы
 * слова не склеивались. Возвращает новое значение и позицию курсора в нём.
 */
function insertDictatedText(
  current: string,
  caret: { start: number; end: number } | null,
  text: string,
): { value: string; caret: number } {
  if (caret === null) {
    const trimmed = current.trimEnd();
    const value = trimmed === '' ? text : `${trimmed} ${text}`;

    return { value, caret: value.length };
  }

  const before = current.slice(0, caret.start);
  const after = current.slice(caret.end);
  const prefix = before === '' || /\s$/u.test(before) ? '' : ' ';
  const suffix = after === '' || /^\s/u.test(after) ? '' : ' ';
  const inserted = `${prefix}${text}${suffix}`;
  const value = `${before}${inserted}${after}`;

  return { value, caret: caret.start + inserted.length };
}

interface AddCardFormProps {
  sourceLanguageCode: string;
  targetLanguageCode: string;
  sourceLabel: string;
  targetLabel: string;
  pending: boolean;
  error: Error | null;
  onAdd: (input: CreateCardRequest) => Promise<void>;
}

function AddCardForm({
  sourceLanguageCode,
  targetLanguageCode,
  sourceLabel,
  targetLabel,
  pending,
  error,
  onAdd,
}: AddCardFormProps) {
  const { t } = useI18n();
  const [termSource, setTermSource] = useState('');
  const [termTarget, setTermTarget] = useState('');
  /** Изображение новой карточки: загружается до отправки формы. */
  const [fileId, setFileId] = useState<string | null>(null);
  const image = useCardImage(fileId, setFileId);
  const [translating, setTranslating] = useState<TranslateDirection | null>(null);
  /** Текст для тоста: ошибку перевода на телефоне иначе не видно. */
  const [toast, setToast] = useState<string | null>(null);
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const targetRef = useRef<HTMLTextAreaElement | null>(null);

  // Уходим со страницы или форма размонтирована — микрофон не должен остаться.
  useEffect(() => stopDictation, []);

  /**
   * Ставит распознанную речь в поле: текст попадает на место курсора, а не в
   * конец — так можно надиктовать часть термина.
   */
  function handleDictation(side: TranslateDirection, text: string): void {
    const element = side === 'source' ? sourceRef.current : targetRef.current;
    const current = side === 'source' ? termSource : termTarget;
    const setValue = side === 'source' ? setTermSource : setTermTarget;
    const caret =
      element === null
        ? null
        : {
            start: element.selectionStart ?? current.length,
            end: element.selectionEnd ?? current.length,
          };
    const inserted = insertDictatedText(current, caret, text);

    setValue(inserted.value);

    // Значение применится после перерисовки — возвращаем курсор за текстом.
    window.requestAnimationFrame(() => {
      if (element === null || !element.isConnected) {
        return;
      }

      element.focus();
      element.setSelectionRange(inserted.caret, inserted.caret);
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const source = termSource.trim();
    const target = termTarget.trim();

    if (source.length === 0 || target.length === 0) {
      return;
    }

    try {
      await onAdd({ termSource: source, termTarget: target, fileId });
      setTermSource('');
      setTermTarget('');
      // Файл уже принадлежит новой карточке: форма начинается с чистого листа.
      image.clear();
      // Диктовка относилась к введённой паре — после отправки микрофон лишний.
      stopDictation();
    } catch {
      // Текст ошибки приходит через пропс error из мутации.
    }
  }

  async function handleTranslate(direction: TranslateDirection) {
    const isFromSource = direction === 'source';
    const source = (isFromSource ? termSource : termTarget).trim();

    if (source.length === 0 || translating !== null) {
      return;
    }

    setToast(null);
    setTranslating(direction);

    try {
      const { translated } = await translateText(
        source,
        isFromSource ? sourceLanguageCode : targetLanguageCode,
        isFromSource ? targetLanguageCode : sourceLanguageCode,
      );

      if (isFromSource) {
        setTermTarget(translated);
      } else {
        setTermSource(translated);
      }
    } catch (caught) {
      // Тост, а не строка под формой: на телефоне кнопка и сообщение могут
      // оказаться в разных частях экрана, и ошибку легко не заметить.
      setToast(
        caught instanceof TranslateTimeoutError
          ? t('card.translateTimeout', { seconds: String(caught.timeoutMs / 1000) })
          : describeError(caught, t('card.translateError')),
      );
    } finally {
      setTranslating(null);
    }
  }

  const sourceToTargetLabel = t('card.translateAria', {
    from: sourceLabel,
    to: targetLabel,
  });
  const targetToSourceLabel = t('card.translateAria', {
    from: targetLabel,
    to: sourceLabel,
  });

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="card-form-row card-form-row--with-translate">
        <label className="field">
          <span className="field-label">
            {sourceLabel}
            <DictationButton
              dictationKey="card-new:source"
              languageCode={sourceLanguageCode}
              onText={(text) => handleDictation('source', text)}
              disabled={pending}
            />
          </span>
          <textarea
            ref={sourceRef}
            value={termSource}
            onChange={(event) => setTermSource(event.target.value)}
            onPaste={image.handlePaste}
            rows={2}
            required
          />
        </label>
        <div className="translate-buttons" role="group" aria-label={t('card.translateGroup')}>
          <button
            type="button"
            className="translate-button"
            onClick={() => handleTranslate('source')}
            disabled={pending || translating !== null || termSource.trim() === ''}
            title={sourceToTargetLabel}
            aria-label={sourceToTargetLabel}
          >
            {translating === 'source' ? '…' : '>'}
          </button>
          <button
            type="button"
            className="translate-button"
            onClick={() => handleTranslate('target')}
            disabled={pending || translating !== null || termTarget.trim() === ''}
            title={targetToSourceLabel}
            aria-label={targetToSourceLabel}
          >
            {translating === 'target' ? '…' : '<'}
          </button>
        </div>
        <label className="field">
          <span className="field-label">
            {targetLabel}
            <DictationButton
              dictationKey="card-new:target"
              languageCode={targetLanguageCode}
              onText={(text) => handleDictation('target', text)}
              disabled={pending}
            />
          </span>
          <textarea
            ref={targetRef}
            value={termTarget}
            onChange={(event) => setTermTarget(event.target.value)}
            onPaste={image.handlePaste}
            rows={2}
            required
          />
        </label>
      </div>
      <CardImageField image={image} disabled={pending} alt={t('card.imageAlt')} />
      {error !== null && (
        <p className="form-error" role="alert">
          {describeError(error, t('card.addError'))}
        </p>
      )}
      <button type="submit" className="button" disabled={pending || image.uploading}>
        {pending ? t('card.adding') : t('card.add')}
      </button>
      {toast !== null && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </form>
  );
}

