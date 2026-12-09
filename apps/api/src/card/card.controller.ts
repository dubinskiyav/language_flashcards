import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import type { AuthenticatedStudent } from '../security/authenticated-request.js';
import { CurrentStudent } from '../security/current-student.decorator.js';
import { JwtAuthGuard } from '../security/jwt-auth.guard.js';
import { CardDto } from './dto/card.dto.js';
import { CreateCardDto } from './dto/create-card.dto.js';
import { UpdateCardDto } from './dto/update-card.dto.js';
import { CardService } from './card.service.js';

@ApiTags('cards')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
@UseGuards(JwtAuthGuard)
@Controller()
export class CardController {
  constructor(private readonly card: CardService) {}

  @Get('modules/:moduleId/cards')
  @ApiOperation({ summary: 'Карточки модуля по порядку (только свой модуль)' })
  @ApiOkResponse({ type: [CardDto], description: 'Список карточек' })
  @ApiNotFoundResponse({ description: 'Модуль не найден или принадлежит другому студенту' })
  list(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
  ): Promise<CardDto[]> {
    return this.card.list(moduleId, student.studentId);
  }

  @Post('modules/:moduleId/cards')
  @ApiOperation({ summary: 'Добавить карточку в конец модуля (только автор модуля)' })
  @ApiCreatedResponse({ type: CardDto, description: 'Созданная карточка' })
  @ApiBadRequestResponse({ description: 'Файл не найден или загружен другим студентом' })
  @ApiConflictResponse({ description: 'Изображение уже привязано к другой карточке' })
  @ApiNotFoundResponse({ description: 'Модуль не найден или принадлежит другому студенту' })
  create(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
    @Body() dto: CreateCardDto,
  ): Promise<CardDto> {
    return this.card.create(moduleId, student.studentId, dto);
  }

  @Post('cards/:cardId/duplicate')
  @ApiOperation({
    summary: 'Дублировать карточку: копия встаёт сразу за оригиналом (только автор модуля)',
  })
  @ApiCreatedResponse({ type: CardDto, description: 'Созданная карточка' })
  @ApiNotFoundResponse({ description: 'Карточка не найдена или её модуль чужой' })
  duplicate(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('cardId', new ParseUUIDPipe()) cardId: string,
  ): Promise<CardDto> {
    return this.card.duplicate(cardId, student.studentId);
  }

  @Patch('cards/:cardId')
  @ApiOperation({ summary: 'Изменить термины карточки (только автор модуля)' })
  @ApiOkResponse({ type: CardDto, description: 'Обновлённая карточка' })
  @ApiBadRequestResponse({ description: 'Файл не найден или загружен другим студентом' })
  @ApiConflictResponse({ description: 'Изображение уже привязано к другой карточке' })
  @ApiNotFoundResponse({ description: 'Карточка не найдена или её модуль чужой' })
  update(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('cardId', new ParseUUIDPipe()) cardId: string,
    @Body() dto: UpdateCardDto,
  ): Promise<CardDto> {
    return this.card.update(cardId, student.studentId, dto);
  }

  @Delete('cards/:cardId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Удалить карточку вместе с изображением (только автор модуля)' })
  @ApiNoContentResponse({ description: 'Карточка и её изображение удалены' })
  @ApiNotFoundResponse({ description: 'Карточка не найдена или её модуль чужой' })
  async remove(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('cardId', new ParseUUIDPipe()) cardId: string,
  ): Promise<void> {
    await this.card.remove(cardId, student.studentId);
  }
}
