import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import type { AuthenticatedStudent } from '../security/authenticated-request.js';
import { CurrentStudent } from '../security/current-student.decorator.js';
import { JwtAuthGuard } from '../security/jwt-auth.guard.js';
import { SyncCardsDto, SyncModulesDto } from './dto/sync-response.dto.js';
import { SyncService } from './sync.service.js';

@ApiTags('sync')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
@UseGuards(JwtAuthGuard)
@Controller('sync')
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Get()
  @ApiOperation({ summary: 'Полный список модулей для офлайн-синхронизации' })
  @ApiOkResponse({
    type: SyncModulesDto,
    description: 'Свои модули и публичные модули других студентов',
  })
  modules(@CurrentStudent() student: AuthenticatedStudent): Promise<SyncModulesDto> {
    return this.sync.modules(student.studentId);
  }

  @Get('modules/:moduleId/cards')
  @ApiOperation({ summary: 'Полный список карточек модуля для офлайн-синхронизации' })
  @ApiOkResponse({ type: SyncCardsDto, description: 'Все карточки модуля по порядку' })
  @ApiNotFoundResponse({ description: 'Модуль не найден или недоступен' })
  cards(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
  ): Promise<SyncCardsDto> {
    return this.sync.cards(moduleId, student.studentId);
  }
}
