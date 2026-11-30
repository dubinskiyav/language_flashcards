import { Module } from '@nestjs/common';

import { AppConfigModule } from './config/app-config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { SecurityModule } from './security/security.module.js';
import { AuthModule } from './auth/auth.module.js';
import { StudentModule } from './student/student.module.js';
import { ModuleModule } from './module/module.module.js';
import { CardModule } from './card/card.module.js';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    SecurityModule,
    HealthModule,
    StudentModule,
    AuthModule,
    ModuleModule,
    CardModule,
  ],
})
export class AppModule {}
