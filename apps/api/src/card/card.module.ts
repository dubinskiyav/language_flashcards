import { Module } from '@nestjs/common';

import { FileModule } from '../file/file.module.js';
import { ModuleModule } from '../module/module.module.js';
import { CardController } from './card.controller.js';
import { CardService } from './card.service.js';

@Module({
  imports: [ModuleModule, FileModule],
  controllers: [CardController],
  providers: [CardService],
})
export class CardModule {}
