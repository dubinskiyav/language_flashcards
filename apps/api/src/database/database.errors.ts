/**
 * Ошибки PostgreSQL, разбираемые в коде.
 *
 * `pg` не всегда экспортирует класс `DatabaseError` (зависит от версии),
 * поэтому проверяем по стабильному полю `code`.
 */

function hasCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
}

/** Нарушение уникальности (`unique_violation`, 23505). */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  return hasConstraintViolation(error, '23505', constraint);
}

/** Нарушение CHECK-ограничения (`check_violation`, 23514). */
export function isCheckViolation(error: unknown, constraint?: string): boolean {
  return hasConstraintViolation(error, '23514', constraint);
}

/** Нарушение внешнего ключа (`foreign_key_violation`, 23503). */
export function isForeignKeyViolation(error: unknown, constraint?: string): boolean {
  return hasConstraintViolation(error, '23503', constraint);
}

function hasConstraintViolation(
  error: unknown,
  code: string,
  constraint?: string,
): boolean {
  if (!hasCode(error, code)) {
    return false;
  }

  if (constraint === undefined) {
    return true;
  }

  return (
    'constraint' in (error as object) &&
    (error as { constraint?: unknown }).constraint === constraint
  );
}
