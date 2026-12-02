import { ConflictException, Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';
import { isUniqueViolation } from '../database/database.errors.js';
import type { StudentDto } from './dto/student.dto.js';
import {
  mapStudentRow,
  STUDENT_COLUMNS,
  type StudentRow,
  type StudentWithPasswordRow,
} from './student.mapper.js';

const STUDENT_LOGIN_UQ = 'student_login_uq';
const STUDENT_EMAIL_UQ = 'student_email_uq';

@Injectable()
export class StudentService {
  constructor(private readonly database: DatabaseService) {}

  async findById(studentId: string): Promise<StudentDto | null> {
    const result = await this.database.query<StudentRow>(
      `SELECT ${STUDENT_COLUMNS} FROM student WHERE student_id = $1`,
      [studentId],
    );

    return result.rows[0] === undefined ? null : mapStudentRow(result.rows[0]);
  }

  /** Строка вместе с хэшем пароля: используется только при входе. */
  async findByLogin(login: string): Promise<StudentWithPasswordRow | null> {
    const result = await this.database.query<StudentWithPasswordRow>(
      `SELECT ${STUDENT_COLUMNS}, student_password_hash FROM student WHERE student_login = $1`,
      [login],
    );

    return result.rows[0] ?? null;
  }

  /** Поиск без учёта регистра: email нормализуется при регистрации и правке профиля. */
  async findByEmail(email: string): Promise<StudentDto | null> {
    const result = await this.database.query<StudentRow>(
      `SELECT ${STUDENT_COLUMNS} FROM student WHERE lower(student_email) = lower($1)`,
      [email],
    );

    return result.rows[0] === undefined ? null : mapStudentRow(result.rows[0]);
  }

  /** @returns false, если студента нет (удалён между проверками) */
  async markEmailVerified(studentId: string): Promise<boolean> {
    const result = await this.database.query(
      `UPDATE student
          SET student_email_verified_at = COALESCE(student_email_verified_at, now()),
              student_updated_at = now()
        WHERE student_id = $1`,
      [studentId],
    );

    return (result.rowCount ?? 0) > 0;
  }

  /** Хэш пароля текущего студента: нужен для подтверждения при смене пароля. */
  async findPasswordHashById(studentId: string): Promise<string | null> {
    const result = await this.database.query<{ student_password_hash: string }>(
      'SELECT student_password_hash FROM student WHERE student_id = $1',
      [studentId],
    );

    return result.rows[0]?.student_password_hash ?? null;
  }

  /** @returns false, если студента нет (удалён между проверками) */
  async updatePasswordHash(studentId: string, passwordHash: string): Promise<boolean> {
    const result = await this.database.query(
      `UPDATE student
          SET student_password_hash = $2,
              student_updated_at = now()
        WHERE student_id = $1`,
      [studentId, passwordHash],
    );

    return (result.rowCount ?? 0) > 0;
  }

  /** @throws ConflictException если логин или email уже заняты */
  async create(input: {
    login: string;
    email: string;
    passwordHash: string;
    nickname: string | null;
  }): Promise<StudentDto> {
    try {
      const result = await this.database.query<StudentRow>(
        `INSERT INTO student (student_login, student_email, student_password_hash, student_nickname)
         VALUES ($1, $2, $3, $4)
         RETURNING ${STUDENT_COLUMNS}`,
        [input.login, input.email, input.passwordHash, input.nickname],
      );

      return mapStudentRow(result.rows[0]!);
    } catch (error) {
      if (isUniqueViolation(error, STUDENT_LOGIN_UQ)) {
        throw new ConflictException('Логин уже занят');
      }

      if (isUniqueViolation(error, STUDENT_EMAIL_UQ)) {
        throw new ConflictException('Email уже занят');
      }

      throw error;
    }
  }

  /**
   * Частичное обновление профиля: поля, которых нет в `input`, не меняются,
   * `nickname: null` очищает ник.
   * @throws ConflictException если новый email уже занят
   */
  async updateProfile(
    studentId: string,
    input: { email?: string; nickname?: string | null },
  ): Promise<StudentDto | null> {
    const assignments: string[] = [];
    const values: unknown[] = [studentId];

    if (input.email !== undefined) {
      values.push(input.email);
      assignments.push(`student_email = $${values.length}`);
      // Метка относилась к прежнему адресу: если адрес изменился, нужно подтвердить
      // новый. Все выражения SET видят старую строку, поэтому сравнение корректно.
      assignments.push(
        `student_email_verified_at = CASE
             WHEN lower(student_email) IS DISTINCT FROM lower($${values.length}) THEN NULL
             ELSE student_email_verified_at
           END`,
      );
    }

    if (input.nickname !== undefined) {
      values.push(input.nickname);
      assignments.push(`student_nickname = $${values.length}`);
    }

    if (assignments.length === 0) {
      return this.findById(studentId);
    }

    try {
      const result = await this.database.query<StudentRow>(
        `UPDATE student
            SET ${assignments.join(', ')},
                student_updated_at = now()
          WHERE student_id = $1
          RETURNING ${STUDENT_COLUMNS}`,
        values,
      );

      return result.rows[0] === undefined ? null : mapStudentRow(result.rows[0]);
    } catch (error) {
      if (isUniqueViolation(error, STUDENT_EMAIL_UQ)) {
        throw new ConflictException('Email уже занят');
      }

      throw error;
    }
  }
}
