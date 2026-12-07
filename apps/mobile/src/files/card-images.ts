import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { getAccessToken, getApiUrl, refreshSession } from '@/src/api/http';
import { createProgressPacer } from '@/src/utils/progress';

/**
 * Изображения карточек на диске телефона.
 *
 * Байты лежат в базе за авторизацией, поэтому их скачивает `fetch` с заголовком
 * `Authorization` (у `<Image>` на Android запрос без заголовков получал 401), а
 * готовый файл отдаётся картинке как `file://`.
 *
 * Кэш вечный: `fileId` у изображения не меняется (новое изображение — новый
 * `fileId`), поэтому достаточно проверить наличие файла и не качать его заново.
 * Чистятся файлы только по требованию — из настроек приложения.
 */

/** Каталог в песочнице приложения: переживает перезапуск, живёт до удаления приложения. */
const IMAGES_DIRECTORY = 'card-images';

/** Сколько картинок качаем одновременно в фоне, чтобы не забить сеть и диск. */
const PREFETCH_CONCURRENCY = 3;

/** Зависший запрос не должен держать карточку пустой бесконечно. */
const REQUEST_TIMEOUT_MS = 30_000;

/** В вебе файловой системы приложения нет: там скачанное остаётся data-адресом в памяти. */
const IS_WEB = Platform.OS === 'web';

/** Веб-кэш: `fileId` → `data:image/...`. */
const webCache = new Map<string, string>();

/** Идущие загрузки: на один `fileId` — один запрос, сколько бы мест его ни просило. */
const downloads = new Map<string, Promise<string | null>>();

/** Итог запроса байтов; `unauthorized` отдельно — это сигнал об истёкшей сессии. */
type ImageResponse =
  | { ok: true; bytes: Uint8Array; mimeType: string }
  | { ok: false; unauthorized: boolean };

/** Итог фоновой закачки: сколько картинок скачано сейчас и сколько не доехало. */
export interface CardImagesDownloadResult {
  downloaded: number;
  failed: number;
}

/** Сколько делений у полоски прогресса загрузки изображений. */
export const IMAGES_PROGRESS_STEPS = 10;

/**
 * Первое деление — «количество изображений известно»; остальные девять
 * растянуты на сами загрузки.
 */
const IMAGES_FREE_STEPS = 1;

/** Быстрее трёх секунд прогресс не идёт, даже если картинки уже в кэше. */
const IMAGES_MIN_DURATION_MS = 3000;

/** Параметры фоновой закачки изображений. */
export interface PrefetchCardImagesOptions {
  /** Заполненные деления прогресса: 1 — количество известно, 10 — всё обработано. */
  onProgress?: (filled: number) => void;
  /** Минимальная длительность полоски прогресса, мс. */
  minDurationMs?: number;
}

/** Адрес уже скачанного изображения; `null` — файла ещё нет. */
export function getCardImageUri(fileId: string): string | null {
  if (IS_WEB) {
    return webCache.get(fileId) ?? null;
  }

  const file = new File(new Directory(Paths.document, IMAGES_DIRECTORY), fileId);

  return file.exists ? file.uri : null;
}

/**
 * Скачивает изображение, если его ещё нет на диске, и возвращает его адрес.
 * `null` — байты не доехали (нет сети, ошибка сервера, не удалось записать).
 */
export async function downloadCardImage(fileId: string): Promise<string | null> {
  const cached = getCardImageUri(fileId);

  if (cached !== null) {
    return cached;
  }

  const running = downloads.get(fileId);

  if (running !== undefined) {
    return running;
  }

  const task = runDownload(fileId).finally(() => downloads.delete(fileId));
  downloads.set(fileId, task);

  return task;
}

/**
 * Фоновая закачка изображений: открыли модуль — карточки уже на диске,
 * и при показе им не приходится ждать сеть. Ошибки не пробрасываются: картинка
 * докачается при первом показе карточки. Возвращает итог — по нему экран
 * настроек сообщает, что загрузка закончена.
 *
 * Прогресс сообщается номерами делений (0…10): первое — «количество известно»,
 * дальше по мере загрузки. Пейсер держит темп: даже если все файлы уже в кэше,
 * полоска заполняется не быстрее трёх секунд, иначе загрузка выглядит как
 * мгновенный скачок и непонятно, что вообще произошло.
 *
 * Деления всегда идут строго по порядку, без пропусков: воркеров несколько,
 * а `report` выстраивает их в очередь. В конце остаток добирается по одному
 * делению — иначе при одной-двух картинках полоска прыгала бы с первого деления
 * сразу к десятому.
 */
export async function prefetchCardImages(
  fileIds: readonly string[],
  options: PrefetchCardImagesOptions = {},
): Promise<CardImagesDownloadResult> {
  const pending = Array.from(new Set(fileIds)).filter(
    (fileId) => getCardImageUri(fileId) === null,
  );
  const result: CardImagesDownloadResult = { downloaded: 0, failed: 0 };

  const pace = createProgressPacer({
    totalSteps: IMAGES_PROGRESS_STEPS,
    minDurationMs: options.minDurationMs ?? IMAGES_MIN_DURATION_MS,
    freeSteps: IMAGES_FREE_STEPS,
  });
  const pacedSteps = IMAGES_PROGRESS_STEPS - IMAGES_FREE_STEPS;
  let completed = 0;
  let reported = 0;
  /** Хвост очереди сообщений о прогрессе. */
  let queue: Promise<void> = Promise.resolve();

  /** Ставит деление в очередь: повторные и отставшие шаги гасятся, порядок строгий. */
  const report = (filled: number): Promise<void> => {
    const target = Math.min(Math.max(filled, 0), IMAGES_PROGRESS_STEPS);

    queue = queue.then(async () => {
      if (target <= reported) {
        return;
      }

      reported = target;
      await pace(target);
      options.onProgress?.(target);
    });

    return queue;
  };

  // Количество изображений известно — первое деление.
  await report(IMAGES_FREE_STEPS);

  if (pending.length === 0) {
    // Качать нечего, но этапы всё равно проходим по одному: иначе полоска
    // мигала бы сразу заполненной и было бы не понять, всё ли в порядке.
    for (let step = IMAGES_FREE_STEPS + 1; step <= IMAGES_PROGRESS_STEPS; step += 1) {
      await report(step);
    }

    return result;
  }

  let next = 0;

  /** Берёт следующий `fileId`, пока очередь не кончится: так держим не больше N загрузок. */
  const worker = async (): Promise<void> => {
    while (next < pending.length) {
      const fileId = pending[next]!;
      next += 1;

      if ((await downloadCardImage(fileId)) === null) {
        result.failed += 1;
      } else {
        result.downloaded += 1;
      }

      completed += 1;
      await report(IMAGES_FREE_STEPS + Math.round((pacedSteps * completed) / pending.length));
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(PREFETCH_CONCURRENCY, pending.length) }, () => worker()),
  );

  // Добираем оставшиеся деления по одному: один-два файла не должны прыжком
  // заполнять полоску до конца.
  for (let step = reported + 1; step <= IMAGES_PROGRESS_STEPS; step += 1) {
    await report(step);
  }

  return result;
}

/** Удаляет все скачанные изображения: каталог с файлами и веб-кэш. */
export function deleteAllCardImages(): void {
  webCache.clear();

  if (IS_WEB) {
    return;
  }

  const directory = new Directory(Paths.document, IMAGES_DIRECTORY);

  if (directory.exists) {
    directory.delete();
  }
}

/** Один запрос байтов: адрес с авторизацией, при 401 — повтор после обновления сессии. */
async function requestImage(fileId: string): Promise<ImageResponse> {
  try {
    let response = await sendImageRequest(fileId);

    if (response.status === 401) {
      // Сессию обновляем один раз; сети нет — картинку просто не качаем сейчас.
      if ((await refreshSession()) !== 'ok') {
        return { ok: false, unauthorized: false };
      }

      response = await sendImageRequest(fileId);
    }

    if (!response.ok) {
      if (__DEV__) {
        console.log('[card-images] ответ сервера', response.status, fileId);
      }

      return { ok: false, unauthorized: false };
    }

    return {
      ok: true,
      bytes: new Uint8Array(await response.arrayBuffer()),
      mimeType: response.headers.get('content-type') ?? 'image/jpeg',
    };
  } catch (error) {
    if (__DEV__) {
      console.log('[card-images] нет соединения', fileId, error);
    }

    return { ok: false, unauthorized: false };
  }
}

async function sendImageRequest(fileId: string): Promise<Response> {
  const token = getAccessToken();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(getApiUrl(`/files/${encodeURIComponent(fileId)}`), {
      headers: {
        Accept: 'image/*',
        ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function runDownload(fileId: string): Promise<string | null> {
  const response = await requestImage(fileId);

  if (!response.ok) {
    return null;
  }

  try {
    return await storeImage(fileId, response.bytes, response.mimeType);
  } catch (error) {
    if (__DEV__) {
      console.log('[card-images] не удалось сохранить файл', fileId, error);
    }

    return null;
  }
}

/** Кладёт байты в файл (телефон) или в память (веб) и возвращает адрес для `<Image>`. */
async function storeImage(fileId: string, bytes: Uint8Array, mimeType: string): Promise<string> {
  if (IS_WEB) {
    const uri = `data:${mimeType};base64,${toBase64(bytes)}`;
    webCache.set(fileId, uri);

    return uri;
  }

  const file = new File(imagesDirectory(), fileId);

  if (!file.exists) {
    file.create({ intermediates: true });
  }

  await file.write(bytes);

  return file.uri;
}

/** Каталог изображений; создаётся при первой закачке. */
function imagesDirectory(): Directory {
  const directory = new Directory(Paths.document, IMAGES_DIRECTORY);

  if (!directory.exists) {
    directory.create({ idempotent: true, intermediates: true });
  }

  return directory;
}

/** Байты → base64 для data-адреса: только веб, где `btoa` есть в браузере. */
function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...Array.from(bytes.subarray(offset, offset + chunkSize)));
  }

  return btoa(binary);
}
