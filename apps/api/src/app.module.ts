import { Module } from '@nestjs/common';

import { AppConfigModule } from './config/app-config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { SecurityModule } from './security/security.module.js';
import { AuthModule } from './auth/auth.module.js';
import { StudentsModule } from './students/students.module.js';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    SecurityModule,
    HealthModule,
    StudentsModule,
    AuthModule,
  ],
})
export class AppModule {}
