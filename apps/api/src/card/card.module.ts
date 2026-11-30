import { Module } from '@nestjs/common';

import { ModuleModule } from '../module/module.module.js';
import { CardController } from './card.controller.js';
import { CardService } from './card.service.js';

@Module({
  imports: [ModuleModule],
  controllers: [CardController],
  providers: [CardService],
})
export class CardModule {}
