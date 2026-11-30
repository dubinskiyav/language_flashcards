import { Module } from '@nestjs/common';

import { ModuleController } from './module.controller.js';
import { ModuleService } from './module.service.js';

@Module({
  controllers: [ModuleController],
  providers: [ModuleService],
  exports: [ModuleService],
})
export class ModuleModule {}
