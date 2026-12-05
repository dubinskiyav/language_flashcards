import {
  Body,
  Controller,
  Get,
  Headers,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';

import type { AuthenticatedStudent } from '../security/authenticated-request.js';
import { CurrentStudent } from '../security/current-student.decorator.js';
import { JwtAuthGuard } from '../security/jwt-auth.guard.js';
import { RateLimit } from '../security/rate-limit.decorator.js';
import { RateLimitGuard } from '../security/rate-limit.guard.js';
import { FileDto } from './dto/file.dto.js';
import { UploadFileDto } from './dto/upload-file.dto.js';
import { MAX_IMAGE_BYTES } from './file.constants.js';
import { FileService, type UploadedImage } from './file.service.js';

const MINUTE_MS = 60_000;

/** Год в секундах: содержимое файла неизменяемо (id → те же байты). */
const IMMUTABLE_CACHE_SECONDS = 31_536_000;

@ApiTags('files')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
@UseGuards(JwtAuthGuard)
@Controller('files')
export class FileController {
  constructor(private readonly files: FileService) {}

  @Post()
  // 20 загрузок в минуту с одного IP: ручная загрузка картинок идёт медленнее,
  // а байты ложатся в PostgreSQL — лимит заодно защищает базу.
  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: MINUTE_MS, max: 20 })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Изображение карточки: JPEG, PNG или WebP, не больше 2 МБ',
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        width: { type: 'integer', example: 1280, minimum: 1, maximum: 20_000 },
        height: { type: 'integer', example: 720, minimum: 1, maximum: 20_000 },
      },
    },
  })
  @ApiOperation({ summary: 'Загрузить изображение карточки (до 2 МБ, JPEG/PNG/WebP)' })
  @ApiCreatedResponse({ type: FileDto, description: 'Метаданные сохранённого изображения' })
  upload(
    @CurrentStudent() student: AuthenticatedStudent,
    @UploadedFile() file: UploadedImage | undefined,
    @Body() dto: UploadFileDto,
  ): Promise<FileDto> {
    return this.files.upload(student.studentId, file, dto);
  }

  @Get(':fileId')
  @ApiOperation({ summary: 'Содержимое изображения (только свой файл или файл своей карточки)' })
  @ApiOkResponse({
    description: 'Байты изображения',
    content: { 'image/*': { schema: { type: 'string', format: 'binary' } } },
  })
  @ApiNotFoundResponse({ description: 'Файл не найден или загружен другим студентом' })
  async content(
    @CurrentStudent() student: AuthenticatedStudent,
    @Param('fileId', new ParseUUIDPipe()) fileId: string,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.files.findForStudent(fileId, student.studentId);
    // Байты неизменяемы, поэтому ETag — это их SHA-256: повторный запрос
    // с тем же ETag получает 304 без тела.
    const etag = `"${file.file_sha256}"`;

    response.setHeader('ETag', etag);
    response.setHeader('Cache-Control', `private, max-age=${IMMUTABLE_CACHE_SECONDS}, immutable`);
    // Тип определён по сигнатуре; запрещаем браузеру переопределять его.
    response.setHeader('X-Content-Type-Options', 'nosniff');

    if (matchesEtag(ifNoneMatch, etag)) {
      response.status(HttpStatus.NOT_MODIFIED).end();

      return;
    }

    response.setHeader('Content-Type', file.file_mime_type);
    response.setHeader('Content-Length', String(file.file_content.length));
    response.status(HttpStatus.OK).end(file.file_content);
  }
}

/** Сравнение с `If-None-Match`: заголовок может нести список ETag. */
function matchesEtag(ifNoneMatch: string | undefined, etag: string): boolean {
  if (ifNoneMatch === undefined) {
    return false;
  }

  return ifNoneMatch
    .split(',')
    .map((value) => value.trim())
    .some((value) => value === etag || value === '*');
}
