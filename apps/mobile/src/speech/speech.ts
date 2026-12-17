/**
 * Озвучка терминов через `expo-speech` голосом устройства.
 *
 * Звук синтезирует сама система (Android TextToSpeech, iOS AVSpeechSynthesizer),
 * поэтому озвучка бесплатна и работает офлайн, без запросов на сервер.
 * Состояние общее на всё приложение: одновременно читается только один текст,
 * запуск новой озвучки останавливает предыдущую.
 */

/**
 * Типы синтезатора берём статически, а сам модуль подгружаем лениво (см.
 * `getSpeech`): `expo-speech` бросает исключение уже при импорте, если
 * нативного модуля нет в приложении — например, в старой сборке APK.
 */
import type * as ExpoSpeech from 'expo-speech';

type SpeechModule = typeof ExpoSpeech;

/** Скорость чтения: 1.0 — обычная, чуть медленнее удобнее для терминов. */
const SPEECH_RATE = 0.95;

/**
 * ISO 639-1 → BCP-47. Синтезатор подбирает голос по полному тегу с регионом,
 * поэтому для языков справочника задаём основной вариант.
 */
const BCP47_BY_LANGUAGE: Readonly<Record<string, string>> = {
  ar: 'ar-SA',
  az: 'az-AZ',
  be: 'be-BY',
  bg: 'bg-BG',
  bn: 'bn-BD',
  ca: 'ca-ES',
  cs: 'cs-CZ',
  da: 'da-DK',
  de: 'de-DE',
  el: 'el-GR',
  en: 'en-US',
  es: 'es-ES',
  et: 'et-EE',
  fa: 'fa-IR',
  fi: 'fi-FI',
  fr: 'fr-FR',
  he: 'he-IL',
  hi: 'hi-IN',
  hr: 'hr-HR',
  hu: 'hu-HU',
  hy: 'hy-AM',
  id: 'id-ID',
  it: 'it-IT',
  ja: 'ja-JP',
  ka: 'ka-GE',
  kk: 'kk-KZ',
  ko: 'ko-KR',
  lt: 'lt-LT',
  lv: 'lv-LV',
  ms: 'ms-MY',
  nl: 'nl-NL',
  no: 'nb-NO',
  pl: 'pl-PL',
  pt: 'pt-BR',
  ro: 'ro-RO',
  ru: 'ru-RU',
  sk: 'sk-SK',
  sl: 'sl-SI',
  sr: 'sr-RS',
  sv: 'sv-SE',
  th: 'th-TH',
  tr: 'tr-TR',
  uk: 'uk-UA',
  ur: 'ur-PK',
  uz: 'uz-UZ',
  vi: 'vi-VN',
  zh: 'zh-CN',
};

export interface SpeechSnapshot {
  /** Ключ кнопки, текст которой звучит сейчас; null — тишина. */
  activeKey: string | null;
  /** Ключ кнопки, на которой озвучка не удалась. */
  errorKey: string | null;
}

let snapshot: SpeechSnapshot = { activeKey: null, errorKey: null };

const listeners = new Set<() => void>();

/** Номер сеанса: колбэки остановленной озвучки не должны менять состояние. */
let session = 0;

/** `undefined` — ещё не загружали, `null` — модуля в приложении нет. */
let speechModule: SpeechModule | null | undefined;

function getSpeech(): SpeechModule | null {
  if (speechModule === undefined) {
    try {
      // Синхронный require здесь вынужденный: модуль грузится лениво при первом
      // нажатии, а статический импорт падает уже при загрузке приложения в
      // старых сборках APK без нативного модуля expo-speech.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      speechModule = require('expo-speech') as SpeechModule;
    } catch {
      speechModule = null;
    }
  }

  return speechModule;
}

export function subscribeSpeech(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getSpeechSnapshot(): SpeechSnapshot {
  return snapshot;
}

function update(patch: Partial<SpeechSnapshot>): void {
  if (patch.activeKey === snapshot.activeKey && patch.errorKey === snapshot.errorKey) {
    return;
  }

  snapshot = { ...snapshot, ...patch };

  for (const listener of listeners) {
    listener();
  }
}

/** Тег языка для синтезатора: `ru` → `ru-RU`, неизвестный код — как есть. */
export function speechLanguage(code: string): string {
  const normalized = code.trim().toLowerCase();
  const [base = ''] = normalized.split('-');

  return BCP47_BY_LANGUAGE[base] ?? normalized;
}

/**
 * Найденные голоса: тег языка → идентификатор голоса. Система отдаёт один
 * и тот же список, поэтому повторно спрашиваем только про ненайденные языки —
 * так доустановленный голос подхватывается без перезапуска приложения.
 */
const voiceByTag = new Map<string, string>();

/** `ru_RU`, `RU-ru` → `ru-ru`: теги от Android, iOS и из настроек пишутся по-разному. */
function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/_/g, '-');
}

/**
 * Ищет установленный в системе голос для языка.
 *
 * Возвращает идентификатор голоса, `null` — если голоса для языка нет,
 * `undefined` — если список голосов получить не удалось (тогда читаем с одним
 * `language`, как раньше: без списка незачем отказывать в озвучке).
 */
async function findVoice(
  speech: SpeechModule,
  languageTag: string
): Promise<string | null | undefined> {
  const tag = normalizeTag(languageTag);
  const cached = voiceByTag.get(tag);

  if (cached !== undefined) {
    return cached;
  }

  let voices: ExpoSpeech.Voice[];

  try {
    voices = await speech.getAvailableVoicesAsync();
  } catch {
    return undefined;
  }

  if (!Array.isArray(voices) || voices.length === 0) {
    // Пустой список значит «синтезатор ещё не готов или не умеет отчитываться».
    return undefined;
  }

  const [base = ''] = tag.split('-');
  let exactMatch: string | undefined;
  let sameLanguage: string | undefined;

  for (const voice of voices) {
    const voiceTag = normalizeTag(voice.language ?? '');

    if (voiceTag === tag) {
      exactMatch ??= voice.identifier;
      continue;
    }

    if (voiceTag.split('-')[0] === base) {
      sameLanguage ??= voice.identifier;
    }
  }

  const found = exactMatch ?? sameLanguage;

  if (found !== undefined) {
    voiceByTag.set(tag, found);
  }

  return found ?? null;
}

/** Начинает озвучку текста; предыдущая озвучка останавливается. */
export function speak(key: string, text: string, languageCode: string): void {
  const phrase = text.trim();

  if (phrase === '') {
    return;
  }

  session += 1;
  const current = session;

  update({ activeKey: key, errorKey: null });

  const finish = (): void => {
    if (current === session) {
      update({ activeKey: null });
    }
  };

  const fail = (): void => {
    if (current !== session) {
      return;
    }

    session += 1;
    update({ activeKey: null, errorKey: key });
  };

  const speech = getSpeech();

  if (speech === null) {
    fail();
    return;
  }

  const languageTag = speechLanguage(languageCode);

  try {
    // `speak()` складывает реплики в очередь, поэтому перед новой озвучкой
    // останавливаем предыдущую: иначе новый термин прочитается после старого.
    void speech
      .stop()
      .catch(() => undefined)
      .then(async () => {
        if (current !== session) {
          return;
        }

        // Голос ищем только по нажатию (и только при первом чтении на этом
        // языке): список голосов системы не тормозит показ карточек.
        const voice = await findVoice(speech, languageTag);

        if (current !== session) {
          return;
        }

        if (voice === null) {
          // Голоса для языка в системе нет: читать «чужим» голосом нельзя,
          // иначе русский текст звучит по-английски и наоборот.
          fail();
          return;
        }

        speech.speak(phrase.slice(0, speech.maxSpeechInputLength), {
          language: languageTag,
          // `voice` есть только когда система его подтвердила (см. `findVoice`);
          // без этого параметра Android подставляет голос по умолчанию.
          ...(voice === undefined ? {} : { voice }),
          rate: SPEECH_RATE,
          // iOS: отдельная аудиосессия — иначе на iPhone с включённым бесзвучным
          // режимом (рычажок сбоку) речи не слышно.
          useApplicationAudioSession: false,
          onDone: finish,
          onStopped: finish,
          onError: fail,
        });
      })
      .catch(fail);
  } catch {
    fail();
  }
}

/** Останавливает озвучку; повторный вызов безопасен. */
export function stopSpeech(): void {
  session += 1;
  update({ activeKey: null });

  const speech = getSpeech();

  if (speech === null) {
    return;
  }

  try {
    void speech.stop().catch(() => undefined);
  } catch {
    // Синтезатор уже недоступен — останавливать нечего.
  }
}

/** Повторное нажатие на ту же кнопку останавливает озвучку. */
export function toggleSpeech(key: string, text: string, languageCode: string): void {
  if (snapshot.activeKey === key) {
    stopSpeech();
    return;
  }

  speak(key, text, languageCode);
}
