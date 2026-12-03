import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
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
import { ModuleProgressDto } from './dto/module-progress.dto.js';
import { SaveCardAnswerDto } from './dto/save-card-answer.dto.js';
import { SetCurrentCardDto } from './dto/set-current-card.dto.js';
import { ProgressService } from './progress.service.js';

@ApiTags('progress')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
@UseGuards(JwtAuthGuard)
@Controller('modules')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get(':moduleId/progress')
  @ApiOperation({ summary: 'Прогресс изучения модуля текущим студентом' })
  @ApiOkResponse({ type: ModuleProgressDto, description: 'Сохранённый прогресс' })
  @ApiNotFoundResponse({ description: 'Модуль не найден или принадлежит другому студенту' })
  find(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
  ): Promise<ModuleProgressDto> {
    return this.progress.find(moduleId, student.studentId);
  }

  @Put(':moduleId/progress/current')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Запомнить текущую карточку изучения' })
  @ApiNoContentResponse({ description: 'Текущая карточка сохранена' })
  @ApiNotFoundResponse({ description: 'Модуль или карточка не найдены' })
  async setCurrent(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
    @Body() dto: SetCurrentCardDto,
  ): Promise<void> {
    await this.progress.setCurrent(moduleId, student.studentId, dto);
  }

  @Post(':moduleId/progress/answers')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Сохранить ответ по карточке' })
  @ApiNoContentResponse({ description: 'Ответ сохранён' })
  @ApiNotFoundResponse({ description: 'Модуль, карточка или следующая карточка не найдены' })
  async saveAnswer(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
    @Body() dto: SaveCardAnswerDto,
  ): Promise<void> {
    await this.progress.saveAnswer(moduleId, student.studentId, dto);
  }

  @Delete(':moduleId/progress')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Очистить прогресс изучения модуля' })
  @ApiNoContentResponse({ description: 'Прогресс очищен' })
  @ApiNotFoundResponse({ description: 'Модуль не найден или принадлежит другому студенту' })
  async reset(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
  ): Promise<void> {
    await this.progress.reset(moduleId, student.studentId);
  }
}
