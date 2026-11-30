import { Injectable } from '@nestjs/common';
import { hash, verify, type Options } from '@node-rs/argon2';

/**
 * Параметры Argon2id по рекомендации OWASP (Password Storage Cheat Sheet):
 * 19 MiB памяти, 2 прохода, 1 поток. Алгоритм по умолчанию в `@node-rs/argon2` —
 * Argon2id (его нельзя указать явным `Algorithm.Argon2id`: это ambient const enum,
 * а сборка идёт с `isolatedModules`).
 */
const ARGON2_OPTIONS: Options = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

@Injectable()
export class PasswordService {
  /**
   * Хэш-заглушка. Проверяется, когда логин не найден, чтобы время ответа
   * не зависело от существования пользователя (иначе логины перечисляются).
   */
  private dummyHashValue = '';

  async onModuleInit(): Promise<void> {
    this.dummyHashValue = await this.hash('dummy-password-for-timing-equalization');
  }

  get dummyHash(): string {
    return this.dummyHashValue;
  }

  hash(password: string): Promise<string> {
    return hash(password, ARGON2_OPTIONS);
  }

  /** Неверный или повреждённый хэш — `false`, а не исключение. */
  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password, ARGON2_OPTIONS);
    } catch {
      return false;
    }
  }
}
