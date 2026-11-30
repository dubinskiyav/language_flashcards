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
  if (!hasCode(error, '23505')) {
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
