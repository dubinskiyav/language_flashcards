import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service.js';
import { LanguageService } from '../language/language.service.js';

/** Бесплатный сервис перевода: ключ не нужен, есть суточная квота на IP. */
const MYMEMORY_ENDPOINT = 'https://api.mymemory.translated.net/get';
const REQUEST_TIMEOUT_MS = 8_000;

interface MyMemoryResponse {
  responseData?: { translatedText?: unknown };
  responseStatus?: unknown;
  responseDetails?: unknown;
}

/**
 * Перевод термина между любыми языками из справочника через MyMemory.
 *
 * Кэша нет: каждый вызов — отдельный запрос к сервису, как и оговорено.
 */
@Injectable()
export class TranslateService {
  private readonly logger = new Logger(TranslateService.name);

  constructor(
    private readonly config: AppConfigService,
    private readonly languages: LanguageService,
  ) {}

  async translate(text: string, from: string, to: string): Promise<string> {
    if (from === to) {
      throw new BadRequestException('Язык источника и перевода должны различаться');
    }

    // Языки должны быть в справочнике: он же ограничивает набор поддерживаемых
    // пар и защищает от произвольных строк в langpair.
    await this.languages.assertSupported([from, to]);

    if (this.config.translateProvider === 'none') {
      throw new ServiceUnavailableException('Перевод отключён на сервере');
    }

    const url = new URL(MYMEMORY_ENDPOINT);
    url.searchParams.set('q', text);
    url.searchParams.set('langpair', `${from}|${to}`);

    if (this.config.myMemoryEmail !== '') {
      url.searchParams.set('de', this.config.myMemoryEmail);
    }

    let response: Awaited<ReturnType<typeof fetch>>;

    try {
      response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch {
      throw new ServiceUnavailableException('Сервис перевода не отвечает, попробуйте позже');
    }

    if (response.status === 429) {
      throw tooManyRequests();
    }

    if (!response.ok) {
      this.logger.warn(`MyMemory вернул HTTP ${response.status}`);
      throw new ServiceUnavailableException('Ошибка сервиса перевода');
    }

    let payload: MyMemoryResponse;

    try {
      payload = (await response.json()) as MyMemoryResponse;
    } catch {
      throw new ServiceUnavailableException('Некорректный ответ сервиса перевода');
    }

    const raw = payload.responseData?.translatedText;
    const translated = typeof raw === 'string' ? decodeEntities(raw).trim() : '';

    // При исчерпании квоты MyMemory присылает предупреждение вместо перевода.
    if (translated === '' || /MYMEMORY WARNING/i.test(translated)) {
      const details =
        typeof payload.responseDetails === 'string' ? payload.responseDetails : 'пустой ответ';
      this.logger.warn(`MyMemory: ${details}`);
      throw tooManyRequests();
    }

    return translated;
  }
}

/** 429 в том же формате тела, что отдаёт `RateLimitGuard`. */
function tooManyRequests(): HttpException {
  return new HttpException(
    {
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      message: 'Дневной лимит перевода исчерпан, попробуйте позже',
    },
    HttpStatus.TOO_MANY_REQUESTS,
  );
}

const HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** MyMemory возвращает текст с HTML-сущностями (например, `&quot;`) — раскрываем их. */
function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    const normalized = entity.toLowerCase();

    if (normalized.startsWith('#x')) {
      const code = Number.parseInt(normalized.slice(2), 16);
      return isValidCodePoint(code) ? String.fromCodePoint(code) : match;
    }

    if (normalized.startsWith('#')) {
      const code = Number.parseInt(normalized.slice(1), 10);
      return isValidCodePoint(code) ? String.fromCodePoint(code) : match;
    }

    return HTML_ENTITIES[normalized] ?? match;
  });
}

function isValidCodePoint(code: number): boolean {
  return Number.isInteger(code) && code > 0 && code <= 0x10ffff;
}
