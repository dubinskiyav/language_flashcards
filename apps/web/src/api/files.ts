import { apiRequest, apiRequestBlob } from './http';
import type { UploadedFile } from './types';

/** Размеры, которые клиент сообщает вместе с файлом. */
export interface UploadImageOptions {
  width?: number | null;
  height?: number | null;
}

/**
 * Загружает изображение карточки (`POST /files`).
 *
 * Каждая загрузка создаёт новый файл: привязать один и тот же `id` к двум
 * карточкам нельзя, поэтому замену изображения всегда начинаем с загрузки.
 */
export function uploadImage(
  file: Blob,
  fileName: string,
  options: UploadImageOptions = {},
): Promise<UploadedFile> {
  const form = new FormData();

  form.append('file', file, fileName);

  if (options.width !== undefined && options.width !== null) {
    form.append('width', String(options.width));
  }

  if (options.height !== undefined && options.height !== null) {
    form.append('height', String(options.height));
  }

  return apiRequest<UploadedFile>('/files', { method: 'POST', body: form });
}

/** Байты изображения (`GET /files/:fileId`); доступны только загрузившему. */
export function fetchImage(fileId: string): Promise<Blob> {
  return apiRequestBlob(`/files/${encodeURIComponent(fileId)}`);
}
