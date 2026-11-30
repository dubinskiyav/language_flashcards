import { Module } from '@nestjs/common';

import { ModuleModule } from '../module/module.module.js';
import { SyncController } from './sync.controller.js';
import { SyncService } from './sync.service.js';

@Module({
  imports: [ModuleModule],
  controllers: [SyncController],
  providers: [SyncService],
})
export class SyncModule {}
