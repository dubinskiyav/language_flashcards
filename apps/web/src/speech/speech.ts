/**
 * Озвучка текста через Web Speech API (`speechSynthesis`).
 *
 * Голоса — те, что установлены в системе или собраны браузером: сервер и
 * платные сервисы не участвуют, поэтому озвучка бесплатна и работает офлайн.
 * Состояние общее на всю страницу: одновременно звучит только один текст,
 * запуск новой озвучки останавливает предыдущую.
 */

import { isIOS } from './platform';

/** Сколько символов отдаём браузеру за один раз: Chrome обрывает длинные реплики. */
const MAX_CHUNK_LENGTH = 180;

/**
 * Пауза перед стартом реплики, мс. iOS-синтезатор зависает, если `speak()` идёт
 * в том же такте, что `cancel()` или колбэк предыдущей реплики.
 */
const SPEECH_GAP = 40;

/** iOS: WebKit читает длинную реплику целиком и плохо переживает частые `speak()`. */
const IS_IOS = isIOS();

/**
 * ISO 639-1 → BCP-47. `speechSynthesis` подбирает голос по полному тегу с
 * регионом, поэтому для языков справочника задаём основной вариант.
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
  /** Браузер умеет синтезировать речь. */
  supported: boolean;
  /** Ключ кнопки, текст которой звучит сейчас; null — тишина. */
  activeKey: string | null;
  /** Ключ кнопки, на которой озвучка не удалась. */
  errorKey: string | null;
}

const SUPPORTED =
  typeof window !== 'undefined' &&
  'speechSynthesis' in window &&
  typeof window.SpeechSynthesisUtterance === 'function';

let snapshot: SpeechSnapshot = { supported: SUPPORTED, activeKey: null, errorKey: null };

const listeners = new Set<() => void>();

/** Номер сеанса: колбэки отменённой озвучки не должны менять состояние. */
let session = 0;

export function subscribeSpeech(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getSpeechSnapshot(): SpeechSnapshot {
  return snapshot;
}

function update(patch: Partial<Pick<SpeechSnapshot, 'activeKey' | 'errorKey'>>): void {
  if (patch.activeKey === snapshot.activeKey && patch.errorKey === snapshot.errorKey) {
    return;
  }

  snapshot = { ...snapshot, ...patch };

  for (const listener of listeners) {
    listener();
  }
}

/** Тег языка для `speechSynthesis`: `ru` → `ru-RU`, неизвестный код — как есть. */
export function speechLanguage(code: string): string {
  const normalized = code.trim().toLowerCase();
  const [base = ''] = normalized.split('-');

  return BCP47_BY_LANGUAGE[base] ?? normalized;
}

/**
 * Режет текст на фразы, которые браузер озвучит подряд.
 *
 * Chrome перестаёт читать длинную реплику примерно через 15 секунд, поэтому
 * текст делим по границам предложений, а слишком длинные фразы — по словам.
 */
export function splitForSpeech(text: string): string[] {
  const chunks: string[] = [];

  for (const sentence of text.split(/(?<=[.!?…;:])\s+|\n+/u)) {
    const phrase = sentence.trim();

    if (phrase === '') {
      continue;
    }

    if (phrase.length <= MAX_CHUNK_LENGTH) {
      chunks.push(phrase);
      continue;
    }

    let chunk = '';

    for (const word of phrase.split(/\s+/u)) {
      if (chunk === '') {
        chunk = word;
        continue;
      }

      if (chunk.length + 1 + word.length > MAX_CHUNK_LENGTH) {
        chunks.push(chunk);
        chunk = word;
        continue;
      }

      chunk = `${chunk} ${word}`;
    }

    if (chunk !== '') {
      chunks.push(chunk);
    }
  }

  return chunks;
}

/**
 * Куски для озвучки. iOS читает длинный текст одной репликой, а каждый лишний
 * `speak()` там — риск зависания, поэтому нарезка остаётся только для Chrome,
 * который обрывает реплики через ~15 секунд.
 */
function chunkForSpeech(text: string): string[] {
  const chunks = splitForSpeech(text);

  if (!IS_IOS || chunks.length <= 1) {
    return chunks;
  }

  return [chunks.join(' ')];
}

/** Голос для языка: сначала точное совпадение тега, затем тот же язык. */
function pickVoice(language: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const tag = language.toLowerCase();
  const base = tag.split('-')[0] ?? '';

  const exact = voices.find((voice) => voice.lang.toLowerCase() === tag);

  if (exact !== undefined) {
    return exact;
  }

  const sameLanguage = voices.filter(
    (voice) => base !== '' && voice.lang.toLowerCase().split('-')[0] === base,
  );

  return sameLanguage.find((voice) => voice.localService) ?? sameLanguage[0] ?? null;
}

/** Читает куски по очереди: следующий стартует после окончания предыдущего. */
function playChunk(
  current: number,
  chunks: readonly string[],
  index: number,
  language: string,
  key: string,
): void {
  if (current !== session) {
    return;
  }

  const chunk = chunks[index];

  if (chunk === undefined) {
    update({ activeKey: null });
    return;
  }

  const utterance = new window.SpeechSynthesisUtterance(chunk);
  utterance.lang = language;

  const voice = pickVoice(language);

  if (voice !== null) {
    utterance.voice = voice;
  }

  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.onend = () => {
    // iOS зависает, если `speak()` звать синхронно из колбэка окончания: уходим в задачу.
    window.setTimeout(() => playChunk(current, chunks, index + 1, language, key), SPEECH_GAP);
  };
  utterance.onerror = (event) => {
    // Отмена — это наш же `cancel()`, ошибкой она не считается.
    if (event.error === 'canceled' || event.error === 'interrupted' || current !== session) {
      return;
    }

    session += 1;
    update({ activeKey: null, errorKey: key });
  };

  window.speechSynthesis.speak(utterance);
}

/** Начинает озвучку текста; предыдущая озвучка останавливается. */
export function speak(key: string, text: string, languageCode: string): void {
  if (!SUPPORTED) {
    return;
  }

  const chunks = chunkForSpeech(text);

  if (chunks.length === 0) {
    return;
  }

  const synth = window.speechSynthesis;
  const busy = synth.speaking || synth.pending;

  stopSpeech();
  update({ activeKey: key, errorKey: null });

  const current = session;
  const language = speechLanguage(languageCode);

  const start = (): void => {
    if (current !== session) {
      return;
    }

    try {
      // Safari после cancel() держит синтезатор в состоянии pause — выходим из него.
      if (synth.paused) {
        synth.resume();
      }

      playChunk(current, chunks, 0, language, key);
    } catch {
      session += 1;
      update({ activeKey: null, errorKey: key });
    }
  };

  // iOS зависает, если `speak()` идёт следом за `cancel()`: разносим их по задачам.
  if (busy) {
    window.setTimeout(start, SPEECH_GAP);
    return;
  }

  start();
}

/** Останавливает озвучку; повторный вызов безопасен. */
export function stopSpeech(): void {
  if (!SUPPORTED) {
    return;
  }

  session += 1;

  const synth = window.speechSynthesis;

  // `cancel()` на молчащем синтезаторе iOS тоже переводит в кривое состояние.
  if (synth.speaking || synth.pending) {
    synth.cancel();
  }

  update({ activeKey: null });
}

/** Повторное нажатие на ту же кнопку останавливает озвучку. */
export function toggleSpeech(key: string, text: string, languageCode: string): void {
  if (snapshot.activeKey === key) {
    stopSpeech();
    return;
  }

  speak(key, text, languageCode);
}
