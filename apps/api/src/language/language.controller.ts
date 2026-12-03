import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { LanguageDto } from './dto/language.dto.js';
import { LanguageService } from './language.service.js';

/**
 * Справочник языков нужен и до входа (выбор пары при регистрации),
 * поэтому эндпоинт публичный.
 */
@ApiTags('languages')
@Controller('languages')
export class LanguageController {
  constructor(private readonly language: LanguageService) {}

  @Get()
  @ApiOperation({ summary: 'Справочник языков (ISO 639-1)' })
  @ApiOkResponse({ type: [LanguageDto], description: 'Языки по алфавиту' })
  list(): Promise<LanguageDto[]> {
    return this.language.list();
  }
}
