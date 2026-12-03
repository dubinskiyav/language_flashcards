import { Module } from '@nestjs/common';

import { LanguageModule } from '../language/language.module.js';
import { TranslateController } from './translate.controller.js';
import { TranslateService } from './translate.service.js';

@Module({
  imports: [LanguageModule],
  controllers: [TranslateController],
  providers: [TranslateService],
})
export class TranslateModule {}
