import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
  Inject,
} from '@nestjs/common';
import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

import { PG_POOL } from './database.constants.js';

/**
 * Тонкая обёртка над `pg.Pool`: явный SQL, параметризованные запросы,
 * транзакции через выделенное соединение.
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseService.name);

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async onModuleInit(): Promise<void> {
    await this.ping();
    this.logger.log('Подключение к PostgreSQL установлено');
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
    this.logger.log('Пул соединений PostgreSQL закрыт');
  }

  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, values === undefined ? undefined : [...values]);
  }

  /**
   * Выполняет функции в транзакции: COMMIT при успехе, ROLLBACK при любой ошибке.
   * Клиент всегда возвращается в пул.
   */
  async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');

      return result;
    } catch (error) {
      await client.query('ROLLBACK');

      throw error;
    } finally {
      client.release();
    }
  }

  async ping(): Promise<void> {
    await this.pool.query('SELECT 1');
  }
}
