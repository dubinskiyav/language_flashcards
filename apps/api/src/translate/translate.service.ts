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

/** Основной бесплатный движок: тот же перевод, что в словаре Chrome, ключ не нужен. */
const GOOGLE_ENDPOINT = 'https://clients5.google.com/translate_a/t';
/** Резервный сервис: ключ не нужен, но память пользовательская, качество ниже. */
const MYMEMORY_ENDPOINT = 'https://api.mymemory.translated.net/get';
/**
 * Предел ожидания одного сервиса: медленный провайдер не должен съедать весь
 * бюджет, иначе резервный вариант уже не успеет ответить.
 */
const REQUEST_TIMEOUT_MS = 2_500;
/**
 * Сколько всего ждём перевод, включая резервный сервис. Клиент обрывает запрос
 * через 5 с (`TRANSLATE_TIMEOUT_MS` в веб-приложении), поэтому сервер обязан
 * ответить раньше — понятной ошибкой, а не молчанием.
 */
const TOTAL_TIMEOUT_MS = 4_500;

interface MyMemoryMatch {
  segment?: unknown;
  translation?: unknown;
  quality?: unknown;
  match?: unknown;
}

interface MyMemoryResponse {
  responseData?: { translatedText?: unknown; match?: unknown };
  responseStatus?: unknown;
  responseDetails?: unknown;
  matches?: unknown;
}

/**
 * Навигационные обрывки из чужих переводов («Ayrıntılar >>», «Подробнее >>»):
 * MyMemory иногда выбирает такую запись с нулевым рейтингом вместо перевода.
 */
const JUNK_TRANSLATION = />>|<<|→/;

/**
 * Перевод термина между любыми языками из справочника.
 *
 * Основной движок — бесплатный эндпоинт Google (ключ не нужен), резервный —
 * MyMemory: у него пользовательская память с мусорными записями, поэтому ответ
 * дополнительно проверяется. Кэша нет: каждый вызов — отдельный запрос.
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

    const provider = this.config.translateProvider;

    if (provider === 'none') {
      throw new ServiceUnavailableException('Перевод отключён на сервере');
    }

    // Единый бюджет на оба сервиса: клиент не должен ждать дольше своего таймаута.
    const deadline = Date.now() + TOTAL_TIMEOUT_MS;

    if (provider === 'google') {
      try {
        return await this.translateWithGoogle(text, from, to, deadline);
      } catch (error) {
        if (!(error instanceof ServiceUnavailableException)) {
          throw error;
        }

        this.logger.warn(`Google: ${error.message}. Пробую MyMemory`);
      }
    }

    return this.translateWithMyMemory(text, from, to, deadline);
  }

  /**
   * Сигнал отмены на оставшуюся часть общего бюджета.
   *
   * Когда бюджет исчерпан, второй сервис уже не поможет — отвечаем 503 сразу,
   * не занимая соединение клиента.
   */
  private timeoutSignal(deadline: number): AbortSignal {
    const remaining = deadline - Date.now();

    if (remaining <= 0) {
      throw new ServiceUnavailableException('Сервис перевода не отвечает, попробуйте позже');
    }

    return AbortSignal.timeout(Math.min(REQUEST_TIMEOUT_MS, remaining));
  }

  /**
   * Перевод через бесплатный эндпоинт Google (клиент словаря Chrome).
   *
   * Ответ — JSON-массив, где первый элемент является переводом целиком; для
   * нескольких строк перевод приходит одной строкой с сохранёнными `\n`.
   */
  private async translateWithGoogle(
    text: string,
    from: string,
    to: string,
    deadline: number,
  ): Promise<string> {
    const url = new URL(GOOGLE_ENDPOINT);
    url.searchParams.set('client', 'dict-chrome-ex');
    url.searchParams.set('sl', from);
    url.searchParams.set('tl', to);
    url.searchParams.set('q', text);

    const signal = this.timeoutSignal(deadline);
    let response: Awaited<ReturnType<typeof fetch>>;

    try {
      response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        signal,
      });
    } catch {
      throw new ServiceUnavailableException('Сервис перевода не отвечает, попробуйте позже');
    }

    if (!response.ok) {
      this.logger.warn(`Google вернул HTTP ${response.status}`);
      throw new ServiceUnavailableException('Ошибка сервиса перевода');
    }

    let payload: unknown;

    try {
      payload = await response.json();
    } catch {
      throw new ServiceUnavailableException('Некорректный ответ сервиса перевода');
    }

    const translated = extractGoogleTranslation(payload);

    if (translated === '') {
      this.logger.warn('Google вернул пустой перевод');
      throw new ServiceUnavailableException('Сервис перевода вернул пустой ответ');
    }

    return translated;
  }

  /** Перевод через MyMemory с отбраковкой мусорных записей пользовательской памяти. */
  private async translateWithMyMemory(
    text: string,
    from: string,
    to: string,
    deadline: number,
  ): Promise<string> {
    const url = new URL(MYMEMORY_ENDPOINT);
    url.searchParams.set('q', text);
    url.searchParams.set('langpair', `${from}|${to}`);

    if (this.config.myMemoryEmail !== '') {
      url.searchParams.set('de', this.config.myMemoryEmail);
    }

    const signal = this.timeoutSignal(deadline);
    let response: Awaited<ReturnType<typeof fetch>>;

    try {
      response = await fetch(url, { signal });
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
    let translated = typeof raw === 'string' ? decodeEntities(raw).trim() : '';

    // При исчерпании квоты MyMemory присылает предупреждение вместо перевода.
    if (translated === '' || /MYMEMORY WARNING/i.test(translated)) {
      const details =
        typeof payload.responseDetails === 'string' ? payload.responseDetails : 'пустой ответ';
      this.logger.warn(`MyMemory: ${details}`);
      throw tooManyRequests();
    }

    // MyMemory хранит пользовательские переводы и иногда выбирает мусорную
    // запись с рейтингом 0 (например, «привет» -> «Ayrıntılar >>»), хотя в
    // ответе есть точные совпадения с нормальным рейтингом.
    if (isSuspicious(payload, text, to, translated)) {
      const alternative = pickBestMatch(text, to, payload.matches);

      if (alternative !== null) {
        if (alternative.toLowerCase() !== translated.toLowerCase()) {
          this.logger.warn(
            `MyMemory: ненадёжный перевод «${translated}», взят вариант «${alternative}»`,
          );
          translated = alternative;
        }
      } else if (JUNK_TRANSLATION.test(translated)) {
        // Замены нет — не подставляем пользователю обрывок чужого перевода.
        this.logger.warn(`MyMemory: мусорный перевод «${translated}», замены нет`);
        throw new ServiceUnavailableException(
          'Сервис перевода вернул некорректный ответ, попробуйте ещё раз',
        );
      }
    }

    return translated;
  }
}

/**
 * Достаёт перевод из ответа Google.
 *
 * Обычно это `["deniz"]`. На всякий случай поддерживаем вложенные формы
 * (`[["часть 1", "часть 2"]]`), где каждая часть — отдельное предложение.
 */
function extractGoogleTranslation(payload: unknown): string {
  if (typeof payload === 'string') {
    return payload.trim();
  }

  if (!Array.isArray(payload) || payload.length === 0) {
    return '';
  }

  const first = payload[0];

  if (typeof first === 'string') {
    return first.trim();
  }

  if (!Array.isArray(first)) {
    return '';
  }

  const parts: string[] = [];

  for (const item of first) {
    if (typeof item === 'string') {
      parts.push(item);
    } else if (Array.isArray(item) && typeof item[0] === 'string') {
      parts.push(item[0]);
    }
  }

  return parts.join(' ').trim();
}

/** Ответ похож на обрывок чужого перевода, а не на перевод термина. */
function isSuspicious(
  payload: MyMemoryResponse,
  text: string,
  to: string,
  translated: string,
): boolean {
  if (JUNK_TRANSLATION.test(translated) || /^[-–—•*]\s/u.test(translated)) {
    return true;
  }

  // Для русского перевода латиница — почти наверняка чужая запись.
  if (!matchesScript(translated, to)) {
    return true;
  }

  const best = firstMatch(payload.matches);
  const quality = best === null ? Number.NaN : toNumber(best.quality);

  // Точное совпадение (match = 1) с нулевым рейтингом — пользовательская
  // запись, которой никто не подтвердил: доверять ей нельзя.
  if (toNumber(payload.responseData?.match) === 1 && quality === 0) {
    return true;
  }

  // Короткий термин, «переведённый» длинной фразой, — типичный мусор из памяти.
  const inputWords = countWords(text);

  return inputWords <= 2 && countWords(translated) >= inputWords + 3;
}

/**
 * Лучшее точное совпадение из памяти сервиса.
 *
 * MyMemory хранит пользовательские переводы, поэтому первые записи могут быть
 * мусором. Выбираем совпадение с тем же сегментом, подходящим алфавитом и
 * близким числом слов, отдавая приоритет точности совпадения.
 */
function pickBestMatch(text: string, to: string, rawMatches: unknown): string | null {
  if (!Array.isArray(rawMatches)) {
    return null;
  }

  const target = normalize(text);
  const inputWords = countWords(text);
  let best: { translation: string; score: number } | null = null;

  for (const item of rawMatches) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }

    const match = item as MyMemoryMatch;
    const segment = typeof match.segment === 'string' ? normalize(match.segment) : '';
    const translation = typeof match.translation === 'string' ? match.translation.trim() : '';
    const quality = toNumber(match.quality);

    if (
      segment !== target ||
      translation === '' ||
      !Number.isFinite(quality) ||
      quality <= 0 ||
      JUNK_TRANSLATION.test(translation) ||
      /^[-–—•*]\s/u.test(translation) ||
      !matchesScript(translation, to)
    ) {
      continue;
    }

    const matchScore = toNumber(match.match);
    const score =
      1000 +
      (Number.isFinite(matchScore) ? matchScore * 100 : 0) -
      Math.abs(countWords(translation) - inputWords) * 20 +
      Math.min(quality, 100) / 100;

    if (best === null || score > best.score) {
      best = { translation, score };
    }
  }

  return best === null ? null : decodeEntities(best.translation).trim();
}

function firstMatch(rawMatches: unknown): MyMemoryMatch | null {
  return Array.isArray(rawMatches) && typeof rawMatches[0] === 'object' && rawMatches[0] !== null
    ? (rawMatches[0] as MyMemoryMatch)
    : null;
}

function toNumber(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }

  return typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN;
}

const LATIN = /\p{Script=Latin}/u;
const CYRILLIC = /\p{Script=Cyrillic}/u;

/** Грубая проверка, что перевод записан алфавитом целевого языка. */
function matchesScript(translation: string, to: string): boolean {
  if (to === 'ru') {
    return !LATIN.test(translation) || CYRILLIC.test(translation);
  }

  if (to === 'en' || to === 'tr') {
    return !CYRILLIC.test(translation);
  }

  return true;
}

/** Сравнение сегментов без учёта регистра, пробелов и обрамляющей пунктуации. */
function normalize(value: string): string {
  return value
    .trim()
    .replace(/\s+/gu, ' ')
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

function countWords(value: string): number {
  return value
    .trim()
    .split(/\s+/u)
    .filter((word) => word !== '').length;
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
