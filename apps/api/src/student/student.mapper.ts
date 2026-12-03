import type { StudentDto } from './dto/student.dto.js';

/** Строка `main.student` (SQL — snake_case). */
export interface StudentRow {
  student_id: string;
  student_login: string;
  student_email: string;
  student_email_verified_at: Date | null;
  student_nickname: string | null;
  student_source_language_code: string;
  student_target_language_code: string;
  student_ui_locale: string;
  student_created_at: Date;
  student_updated_at: Date;
}

/** Строка студента вместе с хэшем пароля — только для проверки логина. */
export interface StudentWithPasswordRow extends StudentRow {
  student_password_hash: string;
}

/** Колонки профиля в порядке, ожидаемом `mapStudentRow`. */
export const STUDENT_COLUMNS = [
  'student_id',
  'student_login',
  'student_email',
  'student_email_verified_at',
  'student_nickname',
  'student_source_language_code',
  'student_target_language_code',
  'student_ui_locale',
  'student_created_at',
  'student_updated_at',
].join(', ');

export function mapStudentRow(row: StudentRow): StudentDto {
  return {
    id: row.student_id,
    login: row.student_login,
    email: row.student_email,
    emailVerifiedAt: row.student_email_verified_at?.toISOString() ?? null,
    nickname: row.student_nickname,
    sourceLanguageCode: row.student_source_language_code,
    targetLanguageCode: row.student_target_language_code,
    uiLocale: row.student_ui_locale,
    createdAt: row.student_created_at.toISOString(),
    updatedAt: row.student_updated_at.toISOString(),
  };
}
