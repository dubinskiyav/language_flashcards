import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { createCard, deleteCard, fetchCards, updateCard } from '../api/cards';
import { ApiError } from '../api/http';
import { deleteModule, fetchModule } from '../api/modules';
import { moduleKeys } from '../api/queryKeys';
import { translateText } from '../api/translate';
import type { Card, CreateCardRequest, UpdateCardRequest } from '../api/types';
import { describeError } from '../utils/errors';
import { cardsCountLabel } from '../utils/plural';

/** Модуль с карточками; автор может добавлять, менять и удалять их прямо здесь. */
export function ModulePage() {
  const { moduleId = '' } = useParams<{ moduleId: string }>();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftRu, setDraftRu] = useState('');
  const [draftEn, setDraftEn] = useState('');
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null);
  const [confirmingModuleDelete, setConfirmingModuleDelete] = useState(false);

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

  const moduleDeleteMutation = useMutation({
    mutationFn: () => deleteModule(moduleId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: moduleKeys.list() });
      navigate('/', { replace: true });
    },
  });

  if (moduleQuery.isPending) {
    return <p className="muted">Загружаем модуль…</p>;
  }

  if (moduleQuery.isError || moduleQuery.data === undefined) {
    const notFound = moduleQuery.error instanceof ApiError && moduleQuery.error.status === 404;

    return (
      <section className="page">
        <h1>Модуль</h1>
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
  const cards = cardsQuery.data ?? [];
  const isOwner = flashcardModule.isOwner;

  function startEditing(card: Card) {
    editMutation.reset();
    setEditingId(card.id);
    setDraftRu(card.termRu);
    setDraftEn(card.termEn);
  }

  function cancelEditing() {
    editMutation.reset();
    setEditingId(null);
  }

  function handleEditSubmit(event: FormEvent<HTMLFormElement>, card: Card) {
    event.preventDefault();

    const termRu = draftRu.trim();
    const termEn = draftEn.trim();

    if (termRu.length === 0 || termEn.length === 0) {
      return;
    }

    if (termRu === card.termRu && termEn === card.termEn) {
      cancelEditing();
      return;
    }

    editMutation.mutate({ cardId: card.id, input: { termRu, termEn } });
  }

  return (
    <section className="page">
      <p className="breadcrumbs">
        <Link to="/">← Ко всем модулям</Link>
      </p>

      <div className="page-header">
        <h1>{flashcardModule.title}</h1>
        {isOwner && (
          <Link className="button button-secondary" to={`/modules/${flashcardModule.id}/edit`}>
            Редактировать
          </Link>
        )}
      </div>

      <p className="module-meta">
        <span className="badge">{cardsCountLabel(flashcardModule.cardCount)}</span>
        {!isOwner && <span className="badge">чужой модуль — только чтение</span>}
      </p>

      {flashcardModule.description !== null && (
        <p className="module-description">{flashcardModule.description}</p>
      )}

      {cardsQuery.isPending && <p className="muted">Загружаем карточки…</p>}

      {cardsQuery.isError && (
        <p className="form-error" role="alert">
          {describeError(cardsQuery.error, 'Не удалось загрузить карточки')}
        </p>
      )}

      {cardsQuery.isSuccess && cards.length === 0 && (
        <p className="muted">
          {isOwner
            ? 'Карточек пока нет — добавьте первую формой ниже.'
            : 'В этом модуле пока нет карточек.'}
        </p>
      )}

      {cards.length > 0 && (
        <ol className="card-list">
          {cards.map((card) => (
            <li className="card-row" key={card.id}>
              <span className="card-position">{card.position + 1}</span>
              {editingId === card.id ? (
                <form className="card-row-form" onSubmit={(event) => handleEditSubmit(event, card)}>
                  <textarea
                    value={draftRu}
                    onChange={(event) => setDraftRu(event.target.value)}
                    rows={2}
                    aria-label="Термин по-русски"
                    autoFocus
                    required
                  />
                  <textarea
                    value={draftEn}
                    onChange={(event) => setDraftEn(event.target.value)}
                    rows={2}
                    aria-label="Термин по-английски"
                    required
                  />
                  <span className="card-row-actions">
                    <button
                      type="submit"
                      className="button button-small"
                      disabled={editMutation.isPending}
                    >
                      {editMutation.isPending ? 'Сохраняем…' : 'Сохранить'}
                    </button>
                    <button type="button" className="link-button" onClick={cancelEditing}>
                      Отмена
                    </button>
                  </span>
                  {editMutation.isError && (
                    <p className="form-error card-row-error" role="alert">
                      {describeError(editMutation.error, 'Не удалось сохранить карточку')}
                    </p>
                  )}
                </form>
              ) : (
                <>
                  <span className="card-terms">
                    <span className="card-term">{card.termRu}</span>
                    <span className="card-arrow" aria-hidden="true">
                      →
                    </span>
                    <span className="card-term">{card.termEn}</span>
                  </span>
                  {isOwner && (
                    <span className="card-row-actions">
                      {deletingCardId === card.id ? (
                        <>
                          <span className="muted">Удалить?</span>
                          <button
                            type="button"
                            className="link-button link-danger"
                            onClick={() => cardDeleteMutation.mutate(card.id)}
                            disabled={cardDeleteMutation.isPending}
                          >
                            {cardDeleteMutation.isPending ? 'Удаляем…' : 'Да'}
                          </button>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => setDeletingCardId(null)}
                          >
                            Нет
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => startEditing(card)}
                          >
                            Изменить
                          </button>
                          <button
                            type="button"
                            className="link-button link-danger"
                            onClick={() => setDeletingCardId(card.id)}
                          >
                            Удалить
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
          {describeError(cardDeleteMutation.error, 'Не удалось удалить карточку')}
        </p>
      )}

      {isOwner && (
        <div className="form-panel">
          <AddCardForm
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
          <h2>Удаление модуля</h2>
          {moduleDeleteMutation.isError && (
            <p className="form-error" role="alert">
              {describeError(moduleDeleteMutation.error, 'Не удалось удалить модуль')}
            </p>
          )}
          {confirmingModuleDelete ? (
            <p className="delete-confirm">
              <span>Удалить модуль вместе со всеми карточками?</span>
              <button
                type="button"
                className="link-button link-danger"
                onClick={() => moduleDeleteMutation.mutate()}
                disabled={moduleDeleteMutation.isPending}
              >
                {moduleDeleteMutation.isPending ? 'Удаляем…' : 'Да, удалить'}
              </button>
              <button
                type="button"
                className="link-button"
                onClick={() => setConfirmingModuleDelete(false)}
              >
                Отмена
              </button>
            </p>
          ) : (
            <button
              type="button"
              className="button button-danger"
              onClick={() => setConfirmingModuleDelete(true)}
            >
              Удалить модуль
            </button>
          )}
        </div>
      )}
    </section>
  );
}

interface AddCardFormProps {
  pending: boolean;
  error: Error | null;
  onAdd: (input: CreateCardRequest) => Promise<void>;
}

function AddCardForm({ pending, error, onAdd }: AddCardFormProps) {
  const [termRu, setTermRu] = useState('');
  const [termEn, setTermEn] = useState('');
  const [translating, setTranslating] = useState<'toEn' | 'toRu' | null>(null);
  const [translateError, setTranslateError] = useState<unknown>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const ru = termRu.trim();
    const en = termEn.trim();

    if (ru.length === 0 || en.length === 0) {
      return;
    }

    try {
      await onAdd({ termRu: ru, termEn: en });
      setTermRu('');
      setTermEn('');
    } catch {
      // Текст ошибки приходит через пропс error из мутации.
    }
  }

  async function handleTranslate(from: 'ru' | 'en') {
    const source = (from === 'ru' ? termRu : termEn).trim();

    if (source.length === 0 || translating !== null) {
      return;
    }

    setTranslateError(null);
    setTranslating(from === 'ru' ? 'toEn' : 'toRu');

    try {
      const { translated } = await translateText(source, from, from === 'ru' ? 'en' : 'ru');

      if (from === 'ru') {
        setTermEn(translated);
      } else {
        setTermRu(translated);
      }
    } catch (caught) {
      setTranslateError(caught);
    } finally {
      setTranslating(null);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="card-form-row card-form-row--with-translate">
        <label className="field">
          <span>по-русски</span>
          <textarea
            value={termRu}
            onChange={(event) => setTermRu(event.target.value)}
            rows={2}
            required
          />
        </label>
        <div className="translate-buttons" role="group" aria-label="Перевод">
          <button
            type="button"
            className="translate-button"
            onClick={() => handleTranslate('ru')}
            disabled={pending || translating !== null || termRu.trim() === ''}
            title="Перевести с русского на английский"
            aria-label="Перевести с русского на английский"
          >
            {translating === 'toEn' ? '…' : '>'}
          </button>
          <button
            type="button"
            className="translate-button"
            onClick={() => handleTranslate('en')}
            disabled={pending || translating !== null || termEn.trim() === ''}
            title="Перевести с английского на русский"
            aria-label="Перевести с английского на русский"
          >
            {translating === 'toRu' ? '…' : '<'}
          </button>
        </div>
        <label className="field">
          <span>по-английски</span>
          <textarea
            value={termEn}
            onChange={(event) => setTermEn(event.target.value)}
            rows={2}
            required
          />
        </label>
      </div>
      {translateError !== null && (
        <p className="form-error" role="alert">
          {describeError(translateError, 'Не удалось перевести текст')}
        </p>
      )}
      {error !== null && (
        <p className="form-error" role="alert">
          {describeError(error, 'Не удалось добавить карточку')}
        </p>
      )}
      <button type="submit" className="button" disabled={pending}>
        {pending ? 'Добавляем…' : 'Добавить карточку'}
      </button>
    </form>
  );
}

