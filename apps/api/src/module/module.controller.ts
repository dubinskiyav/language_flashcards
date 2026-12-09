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
import { CreateModuleDto } from './dto/create-module.dto.js';
import { ModuleDto } from './dto/module.dto.js';
import { SplitModuleDto } from './dto/split-module.dto.js';
import { UpdateModuleDto } from './dto/update-module.dto.js';
import { ModuleService } from './module.service.js';

@ApiTags('modules')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
@UseGuards(JwtAuthGuard)
@Controller('modules')
export class ModuleController {
  constructor(private readonly module: ModuleService) {}

  @Post()
  @ApiOperation({ summary: 'Создать модуль' })
  @ApiCreatedResponse({ type: ModuleDto, description: 'Созданный модуль' })
  @ApiConflictResponse({ description: 'У студента уже есть модуль с таким названием' })
  create(
    @CurrentStudent() student: AuthenticatedStudent,
    @Body() dto: CreateModuleDto,
  ): Promise<ModuleDto> {
    return this.module.create(student.studentId, dto);
  }

  @Post('library/:moduleId/copy')
  @ApiOperation({ summary: 'Скопировать модуль библиотеки в свои' })
  @ApiCreatedResponse({ type: ModuleDto, description: 'Копия модуля вместе с карточками' })
  @ApiNotFoundResponse({ description: 'Модуль не найден в библиотеке' })
  copyFromLibrary(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
  ): Promise<ModuleDto> {
    return this.module.copyFromLibrary(moduleId, student.studentId);
  }

  @Post(':moduleId/split')
  @ApiOperation({
    summary:
      'Разделить модуль: первые карточки остаются, остальные уходят в новый модуль (только автор)',
  })
  @ApiCreatedResponse({ type: ModuleDto, description: 'Второй модуль с перенесёнными карточками' })
  @ApiBadRequestResponse({ description: 'Номер вне диапазона: 1 … (карточек − 1)' })
  @ApiNotFoundResponse({ description: 'Модуль не найден или принадлежит другому студенту' })
  split(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
    @Body() dto: SplitModuleDto,
  ): Promise<ModuleDto> {
    return this.module.split(moduleId, student.studentId, dto.keepCount);
  }

  @Get()
  @ApiOperation({ summary: 'Модули текущего студента (только свои)' })
  @ApiOkResponse({ type: [ModuleDto], description: 'Список модулей' })
  list(@CurrentStudent() student: AuthenticatedStudent): Promise<ModuleDto[]> {
    return this.module.list(student.studentId);
  }

  @Get('library')
  @ApiOperation({ summary: 'Модули библиотеки (общие модули служебного студента)' })
  @ApiOkResponse({ type: [ModuleDto], description: 'Список модулей библиотеки' })
  listLibrary(@CurrentStudent() student: AuthenticatedStudent): Promise<ModuleDto[]> {
    return this.module.listLibrary(student.studentId);
  }

  @Get(':moduleId')
  @ApiOperation({ summary: 'Модуль с числом карточек (только свой)' })
  @ApiOkResponse({ type: ModuleDto, description: 'Модуль' })
  @ApiNotFoundResponse({ description: 'Модуль не найден или принадлежит другому студенту' })
  findOne(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
  ): Promise<ModuleDto> {
    return this.module.findOwned(moduleId, student.studentId);
  }

  @Patch(':moduleId')
  @ApiOperation({ summary: 'Изменить модуль (только автор)' })
  @ApiOkResponse({ type: ModuleDto, description: 'Обновлённый модуль' })
  @ApiNotFoundResponse({ description: 'Модуль не найден или принадлежит другому студенту' })
  @ApiConflictResponse({ description: 'У студента уже есть модуль с таким названием' })
  update(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
    @Body() dto: UpdateModuleDto,
  ): Promise<ModuleDto> {
    return this.module.update(moduleId, student.studentId, dto);
  }

  @Delete(':moduleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Удалить модуль вместе с карточками (только автор)' })
  @ApiNoContentResponse({ description: 'Модуль удалён' })
  @ApiNotFoundResponse({ description: 'Модуль не найден или принадлежит другому студенту' })
  async remove(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('moduleId', new ParseUUIDPipe()) moduleId: string,
  ): Promise<void> {
    await this.module.remove(moduleId, student.studentId);
  }
}
