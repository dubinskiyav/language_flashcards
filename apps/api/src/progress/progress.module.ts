import { Module } from '@nestjs/common';

import { ModuleModule } from '../module/module.module.js';
import { ProgressController } from './progress.controller.js';
import { ProgressService } from './progress.service.js';

@Module({
  imports: [ModuleModule],
  controllers: [ProgressController],
  providers: [ProgressService],
})
export class ProgressModule {}
