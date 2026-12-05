import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import type { ClipboardEvent, DragEvent } from 'react';

import { uploadImage } from '../api/files';
import type { UploadedFile } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';
import { describeError } from '../utils/errors';
import { ACCEPTED_IMAGE_TYPES, ImagePrepareError, prepareImage } from '../utils/image';
import { CardImage } from './CardImage';

/** Обработчики перетаскивания: их получает контейнер поля. */
interface CardImageDropProps {
  onDragEnter: (event: DragEvent<HTMLElement>) => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
}

/** Всё, что нужно форме карточки от загрузки изображения. */
export interface CardImageController {
  /** Текущее изображение карточки (то, что уйдёт в `fileId`). */
  fileId: string | null;
  uploading: boolean;
  /** Ошибка последней попытки загрузить файл. */
  error: unknown;
  /** Над полем держат файл — подсвечиваем рамку. */
  dragging: boolean;
  /** Загружает первый файл из списка (выбор в диалоге или перетаскивание). */
  attach: (files: FileList | null) => void;
  /** Убирает изображение у карточки; байты удалит сервер при сохранении. */
  clear: () => void;
  /** Сбрасывает состояние загрузки: ошибку и признак «идёт загрузка». */
  reset: () => void;
  /** `Ctrl+V` с картинкой в буфере обмена. */
  handlePaste: (event: ClipboardEvent<HTMLElement>) => void;
  dropProps: CardImageDropProps;
}

/**
 * Состояние загрузки изображения карточки.
 *
 * `fileId` хранит родитель: форма карточки — единственный источник значения,
 * которое уходит в API. Хук ведёт только процесс загрузки, поэтому подходит и
 * форме добавления, и форме редактирования.
 */
export function useCardImage(
  fileId: string | null,
  onChange: (fileId: string | null) => void,
): CardImageController {
  const [dragging, setDragging] = useState(false);
  /** Глубина вложения курсора: `dragleave` приходит и при переходе по детям. */
  const dragDepth = useRef(0);

  const upload = useMutation({
    mutationFn: async (file: File): Promise<UploadedFile> => {
      const prepared = await prepareImage(file);

      return uploadImage(prepared.blob, prepared.fileName, {
        width: prepared.width,
        height: prepared.height,
      });
    },
    onSuccess: (uploaded) => onChange(uploaded.id),
  });

  function attach(files: FileList | null): void {
    const file = files === null ? undefined : files[0];

    if (file === undefined) {
      return;
    }

    dragDepth.current = 0;
    setDragging(false);
    upload.mutate(file);
  }

  function handlePaste(event: ClipboardEvent<HTMLElement>): void {
    const file = Array.from(event.clipboardData.files).find((item) =>
      item.type.startsWith('image/'),
    );

    if (file === undefined) {
      return;
    }

    // Иначе браузер вставил бы в поле ещё и имя файла текстом.
    event.preventDefault();
    attach(filesWith(file));
  }

  return {
    fileId,
    uploading: upload.isPending,
    error: upload.error,
    dragging,
    attach,
    clear: () => {
      upload.reset();
      onChange(null);
    },
    reset: () => upload.reset(),
    handlePaste,
    dropProps: {
      onDragEnter: (event) => {
        event.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      },
      onDragOver: (event) => {
        // Без `preventDefault` браузер не разрешит бросок и откроет файл сам.
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
      },
      onDragLeave: () => {
        dragDepth.current = Math.max(dragDepth.current - 1, 0);

        if (dragDepth.current === 0) {
          setDragging(false);
        }
      },
      onDrop: (event) => {
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        attach(event.dataTransfer.files);
      },
    },
  };
}

/**
 * `FileList` не создать руками, а `attach` ждёт его; для вставки из буфера
 * достаточно обёртки над одним файлом.
 */
function filesWith(file: File): FileList {
  const transfer = new DataTransfer();

  transfer.items.add(file);

  return transfer.files;
}

/** Текст ошибки: подсказка по формату и размеру важнее общего сообщения. */
function describeImageError(error: unknown, t: (key: TranslationKey) => string): string {
  if (error instanceof ImagePrepareError) {
    return t(error.problem === 'type' ? 'card.imageTypeError' : 'card.imageTooLarge');
  }

  return describeError(error, t('card.imageError'));
}

interface CardImageFieldProps {
  image: CardImageController;
  /** Идёт сохранение карточки — менять файл уже нельзя. */
  disabled?: boolean;
  /** Подпись превью: обычно термин карточки. */
  alt: string;
}

/**
 * Поле «Изображение карточки»: превью, выбор файла, перетаскивание и вставка.
 *
 * Формы карточек передают `image.handlePaste` в `onPaste` текстовых полей —
 * картинку из буфера можно вставить прямо во время набора термина.
 */
export function CardImageField({ image, disabled = false, alt }: CardImageFieldProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = disabled || image.uploading;

  return (
    <div
      className={`card-image-field${image.dragging ? ' is-dragging' : ''}`}
      {...image.dropProps}
      onPaste={image.handlePaste}
    >
      <div className="card-image-field-preview">
        {image.fileId === null ? (
          <span className="card-image-placeholder">{t('card.imageEmpty')}</span>
        ) : (
          <CardImage fileId={image.fileId} alt={alt} className="card-image-preview" />
        )}
      </div>

      <div className="card-image-field-actions">
        <button
          type="button"
          className="link-button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          {image.uploading
            ? t('card.imageUploading')
            : image.fileId === null
              ? t('card.imageAdd')
              : t('card.imageReplace')}
        </button>
        {image.fileId !== null && !image.uploading && (
          <button
            type="button"
            className="link-button link-danger"
            onClick={image.clear}
            disabled={busy}
          >
            {t('card.imageRemove')}
          </button>
        )}
        <span className="muted card-image-hint">{t('card.imageHint')}</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        hidden
        onChange={(event) => {
          image.attach(event.target.files);
          // Один и тот же файл можно выбрать повторно — сбрасываем значение.
          event.target.value = '';
        }}
      />

      {image.error !== null && (
        <p className="form-error" role="alert">
          {describeImageError(image.error, t)}
        </p>
      )}
    </div>
  );
}
