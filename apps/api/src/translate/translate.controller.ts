import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../security/jwt-auth.guard.js';
import { RateLimit } from '../security/rate-limit.decorator.js';
import { RateLimitGuard } from '../security/rate-limit.guard.js';
import { TranslateDto, TranslateResultDto } from './dto/translate.dto.js';
import { TranslateService } from './translate.service.js';

const MINUTE_MS = 60_000;

@ApiTags('translate')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Нет или недействителен access-токен' })
@UseGuards(JwtAuthGuard)
@Controller('translate')
export class TranslateController {
  constructor(private readonly translate: TranslateService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  // 30 переводов в минуту с одного IP: кнопка нажимается вручную, этого хватает
  // с запасом, а лимит не даёт выжигать общую бесплатную квоту сервиса.
  @RateLimit({ windowMs: MINUTE_MS, max: 30 })
  @ApiOperation({ summary: 'Перевести термин между языками из справочника (Google, резерв — MyMemory)' })
  @ApiOkResponse({ type: TranslateResultDto, description: 'Перевод' })
  @ApiBadRequestResponse({
    description: 'Пустой или слишком длинный текст, совпадающие или неизвестные языки',
  })
  @ApiTooManyRequestsResponse({ description: 'Слишком много запросов или исчерпан дневной лимит' })
  @ApiServiceUnavailableResponse({ description: 'Сервис перевода недоступен или отключён' })
  async translateText(@Body() dto: TranslateDto): Promise<TranslateResultDto> {
    const translated = await this.translate.translate(dto.text, dto.from, dto.to);

    return { translated };
  }
}
