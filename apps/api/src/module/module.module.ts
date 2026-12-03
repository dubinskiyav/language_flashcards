import { Module } from '@nestjs/common';

import { LanguageModule } from '../language/language.module.js';
import { ModuleController } from './module.controller.js';
import { ModuleService } from './module.service.js';

@Module({
  imports: [LanguageModule],
  controllers: [ModuleController],
  providers: [ModuleService],
  exports: [ModuleService],
})
export class ModuleModule {}
