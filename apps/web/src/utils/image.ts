/**
 * Подготовка изображения карточки к загрузке: проверка формата и уменьшение
 * до разумного размера прямо в браузере.
 *
 * Лимиты повторяют серверные (`apps/api/src/file/file.constants.ts`): байты
 * лежат в PostgreSQL, поэтому большой файл не должен доезжать до API.
 * Уменьшение на клиенте экономит и трафик, и место в базе.
 */

/** Максимальный размер файла — как `limits.fileSize` у multer. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Форматы, которые принимает API: JPEG, PNG и WebP. */
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** Длинная сторона после уменьшения: в карточке больше не нужно. */
const MAX_IMAGE_SIDE = 1280;
/** Качество WebP: 0.85 неотличимо от исходника на глаз при вдвое меньшем весе. */
const IMAGE_QUALITY = 0.85;

/** Почему файл не подошёл: тип не тот или размер не влез в лимит. */
export type ImagePrepareProblem = 'type' | 'size';

/** Ошибка подготовки файла; текст для интерфейса выбирает компонент. */
export class ImagePrepareError extends Error {
  readonly problem: ImagePrepareProblem;

  constructor(problem: ImagePrepareProblem) {
    super(problem === 'type' ? 'Неподдерживаемый тип изображения' : 'Изображение слишком большое');
    this.name = 'ImagePrepareError';
    this.problem = problem;
  }
}

/** Файл, готовый к `POST /files`. */
export interface PreparedImage {
  blob: Blob;
  /** Имя с расширением, соответствующим итоговому формату. */
  fileName: string;
  /** Размеры после уменьшения; null — уменьшить не удалось. */
  width: number | null;
  height: number | null;
}

/**
 * Проверяет файл, уменьшает его и возвращает готовые байты с размерами.
 *
 * Если браузер не смог декодировать картинку, файл уходит как есть — формат
 * всё равно проверяет сервер по сигнатуре. Ошибка размера в этом случае
 * считается по исходному файлу.
 *
 * @throws ImagePrepareError если тип не поддерживается или файл не влез в лимит
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (file.type !== '' && !isAcceptedType(file.type)) {
    throw new ImagePrepareError('type');
  }

  const resized = await resizeImage(file);

  if (resized === null) {
    if (file.size > MAX_IMAGE_BYTES) {
      throw new ImagePrepareError('size');
    }

    return { blob: file, fileName: file.name, width: null, height: null };
  }

  if (resized.blob.size > MAX_IMAGE_BYTES) {
    throw new ImagePrepareError('size');
  }

  return {
    blob: resized.blob,
    fileName: replacedExtension(file.name, resized.blob.type),
    width: resized.width,
    height: resized.height,
  };
}

function isAcceptedType(type: string): boolean {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type);
}

interface ResizedImage {
  blob: Blob;
  width: number;
  height: number;
}

/** Уменьшает картинку до `MAX_IMAGE_SIDE` и перекодирует её в WebP. */
async function resizeImage(file: Blob): Promise<ResizedImage | null> {
  const bitmap = await decodeImage(file);

  if (bitmap === null) {
    return null;
  }

  try {
    const longestSide = Math.max(bitmap.width, bitmap.height);
    const scale = longestSide > MAX_IMAGE_SIDE ? MAX_IMAGE_SIDE / longestSide : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');

    if (context === null) {
      return null;
    }

    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await toBlob(canvas);

    return blob === null ? null : { blob, width, height };
  } finally {
    // Пиксели декодированной картинки занимают память до явного освобождения.
    bitmap.close();
  }
}

async function decodeImage(blob: Blob): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(blob);
  } catch {
    return null;
  }
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    // Браузер без поддержки WebP сам отдаст PNG — расширение поправим ниже.
    canvas.toBlob((blob) => resolve(blob), 'image/webp', IMAGE_QUALITY);
  });
}

function replacedExtension(name: string, mimeType: string): string {
  const base = name.replace(/\.[^./\\]+$/u, '').trim();
  const extension = mimeType === 'image/webp' ? 'webp' : mimeType === 'image/png' ? 'png' : 'jpg';

  return `${base === '' ? 'image' : base}.${extension}`;
}
