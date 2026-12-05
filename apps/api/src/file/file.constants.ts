/**
 * Ограничения на изображения карточек.
 *
 * Лимит держится в трёх местах и должен совпадать: `limits.fileSize` у multer,
 * проверка размера в сервисе и `client_max_body_size` в nginx перед API.
 * 2 МБ хватает на обложку 1280 px в WebP с запасом; байты лежат в базе,
 * поэтому лимит защищает и PostgreSQL.
 */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Разрешённые типы: только растровые форматы без встроенных скриптов. */
export const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number];

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const RIFF_SIGNATURE = 'RIFF';
const WEBP_SIGNATURE = 'WEBP';

/**
 * Определяет тип по сигнатуре содержимого.
 *
 * Заголовку `Content-Type` от клиента не доверяем: его легко подделать, а
 * браузер иногда присылает `application/octet-stream` вместо реального типа.
 * Возвращает `null`, если это не JPEG, PNG или WebP.
 */
export function sniffImageMimeType(content: Buffer): ImageMimeType | null {
  if (content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff) {
    return 'image/jpeg';
  }

  if (content.length >= PNG_SIGNATURE.length && content.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'image/png';
  }

  if (
    content.length >= 12 &&
    content.subarray(0, 4).toString('latin1') === RIFF_SIGNATURE &&
    content.subarray(8, 12).toString('latin1') === WEBP_SIGNATURE
  ) {
    return 'image/webp';
  }

  return null;
}
