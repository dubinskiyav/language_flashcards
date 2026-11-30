import { Global, Module } from '@nestjs/common';
import { Pool } from 'pg';

import { AppConfigService } from '../config/app-config.service.js';
import { PG_POOL } from './database.constants.js';
import { DatabaseService } from './database.service.js';

@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): Pool =>
        new Pool({
          connectionString: config.databaseUrl,
          max: config.dbPoolMax,
          idleTimeoutMillis: 30_000,
          connectionTimeoutMillis: 5_000,
          application_name: 'language_flashcards_api',
          // Все объекты схемы живут в main; без этого unqualified-имена
          // (card, module, ...) не находятся.
          options: '-c search_path=main,public',
        }),
    },
    DatabaseService,
  ],
  exports: [PG_POOL, DatabaseService],
})
export class DatabaseModule {}
