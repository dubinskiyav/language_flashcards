import { Module } from '@nestjs/common';

import { AppConfigModule } from './config/app-config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { EmailVerificationModule } from './email-verification/email-verification.module.js';
import { HealthModule } from './health/health.module.js';
import { LanguageModule } from './language/language.module.js';
import { MailModule } from './mail/mail.module.js';
import { SecurityModule } from './security/security.module.js';
import { AuthModule } from './auth/auth.module.js';
import { StudentModule } from './student/student.module.js';
import { ModuleModule } from './module/module.module.js';
import { CardModule } from './card/card.module.js';
import { FileModule } from './file/file.module.js';
import { ProgressModule } from './progress/progress.module.js';
import { SyncModule } from './sync/sync.module.js';
import { TranslateModule } from './translate/translate.module.js';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    MailModule,
    EmailVerificationModule,
    SecurityModule,
    HealthModule,
    LanguageModule,
    StudentModule,
    AuthModule,
    ModuleModule,
    CardModule,
    FileModule,
    ProgressModule,
    SyncModule,
    TranslateModule,
  ],
})
export class AppModule {}
