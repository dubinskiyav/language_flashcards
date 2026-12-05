import type { ImageMimeType } from './file.constants.js';
import type { FileDto } from './dto/file.dto.js';

/** Строка `main.file` без содержимого (SQL — snake_case). */
export interface FileRow {
  file_id: string;
  file_student_id: string;
  file_name: string;
  file_mime_type: string;
  file_size: number;
  file_sha256: string;
  file_width: number | null;
  file_height: number | null;
  file_created_at: Date;
}

/** Строка `main.file` вместе с байтами — только для отдачи содержимого. */
export interface FileContentRow extends FileRow {
  file_content: Buffer;
}

const FILE_COLUMN_NAMES = [
  'file_id',
  'file_student_id',
  'file_name',
  'file_mime_type',
  'file_size',
  'file_sha256',
  'file_width',
  'file_height',
  'file_created_at',
] as const;

/** Колонки файла для `RETURNING`/`SELECT` без алиаса. */
export const FILE_COLUMNS = FILE_COLUMN_NAMES.join(', ');

/** Те же колонки с алиасом `f` (для join-запросов). */
export const FILE_COLUMNS_F = FILE_COLUMN_NAMES.map((column) => `f.${column}`).join(', ');

export function mapFileRow(row: FileRow): FileDto {
  return {
    id: row.file_id,
    name: row.file_name,
    mimeType: row.file_mime_type as ImageMimeType,
    size: row.file_size,
    width: row.file_width,
    height: row.file_height,
    createdAt: row.file_created_at.toISOString(),
  };
}
