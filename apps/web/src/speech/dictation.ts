/**
 * Диктовка через Web Speech API (`SpeechRecognition`): распознанный текст
 * отдаётся вызывающему коду, который вставляет его в поле ввода.
 *
 * В отличие от озвучки это не офлайн: Chrome и Edge отправляют запись на свои
 * серверы, поэтому нужен интернет. Firefox распознавание не поддерживает —
 * там кнопки не будет. Состояние общее на страницу: одновременно слушаем
 * только одно поле.
 */

import { speechLanguage, stopSpeech } from './speech';

/** Интерфейс `SpeechRecognition` в `lib.dom.d.ts` отсутствует — описываем нужное. */
interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

/** Хром и Safari выставляют распознавание под префиксом `webkit`. */
function getRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const scoped = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

  return scoped.SpeechRecognition ?? scoped.webkitSpeechRecognition ?? null;
}

/**
 * Пауза перед перезапуском сеанса, мс. Chrome обрывает сеанс по тишине,
 * iOS Safari не умеет `continuous` — оба случая лечим перезапуском.
 */
const RESTART_DELAY = 250;

/** Тишина, после которой микрофон выключается сам, мс. */
const SILENCE_TIMEOUT = 5000;

export interface DictationSnapshot {
  /** Браузер умеет распознавать речь. */
  supported: boolean;
  /** Ключ поля, которое слушаем сейчас; null — микрофон выключен. */
  activeKey: string | null;
  /** Ключ поля, на котором распознавание не удалось. */
  errorKey: string | null;
}

const SUPPORTED = getRecognitionConstructor() !== null;

let snapshot: DictationSnapshot = { supported: SUPPORTED, activeKey: null, errorKey: null };

const listeners = new Set<() => void>();

/** Номер сеанса: колбэки закрытого микрофона не должны менять состояние. */
let session = 0;

let recognition: BrowserSpeechRecognition | null = null;
let restartTimer: number | null = null;
let silenceTimer: number | null = null;
let language = '';
let onText: ((text: string) => void) | null = null;

export function subscribeDictation(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getDictationSnapshot(): DictationSnapshot {
  return snapshot;
}

function update(patch: Partial<Pick<DictationSnapshot, 'activeKey' | 'errorKey'>>): void {
  if (patch.activeKey === snapshot.activeKey && patch.errorKey === snapshot.errorKey) {
    return;
  }

  snapshot = { ...snapshot, ...patch };

  for (const listener of listeners) {
    listener();
  }
}

function clearRestart(): void {
  if (restartTimer !== null) {
    window.clearTimeout(restartTimer);
    restartTimer = null;
  }
}

function clearSilence(): void {
  if (silenceTimer !== null) {
    window.clearTimeout(silenceTimer);
    silenceTimer = null;
  }
}

/**
 * Начинает отсчёт тишины заново: 5 секунд без речи — и микрофон выключается
 * сам, чтобы кнопка не оставалась «слушающей» и запись не уходила в сервис.
 */
function touchSilence(current: number): void {
  clearSilence();
  silenceTimer = window.setTimeout(() => {
    silenceTimer = null;

    if (current === session) {
      stopDictation();
    }
  }, SILENCE_TIMEOUT);
}

/** Глушит микрофон и снимает обработчики; состояние не трогает. */
function releaseRecognition(): void {
  clearRestart();
  clearSilence();

  const current = recognition;
  recognition = null;
  onText = null;

  if (current === null) {
    return;
  }

  current.onresult = null;
  current.onerror = null;
  current.onend = null;

  try {
    current.abort();
  } catch {
    // Уже остановлено — ничего страшного.
  }
}

/** Закрывает сеанс: дальше колбэки старого распознавания игнорируются. */
function closeSession(failedKey: string | null = null): void {
  session += 1;
  releaseRecognition();
  update({ activeKey: null, errorKey: failedKey });
}

function readFinalText(event: SpeechRecognitionEvent): string {
  let text = '';

  for (let index = event.resultIndex; index < event.results.length; index += 1) {
    const result = event.results[index];

    if (result === undefined || !result.isFinal) {
      continue;
    }

    text += `${result[0]?.transcript ?? ''} `;
  }

  return text.trim();
}

/** Запускает (или перезапускает) распознавание в рамках текущего сеанса. */
function openSession(current: number): void {
  if (current !== session) {
    return;
  }

  const Recognition = getRecognitionConstructor();

  if (Recognition === null) {
    return;
  }

  const instance = new Recognition();
  instance.lang = language;
  instance.continuous = true;
  instance.interimResults = true;
  instance.maxAlternatives = 1;

  instance.onresult = (event) => {
    if (current !== session) {
      return;
    }

    // Любой результат — признак речи: отсчёт тишины начинается заново.
    touchSilence(current);

    const text = readFinalText(event);

    if (text !== '') {
      onText?.(text);
    }
  };

  instance.onerror = (event) => {
    // Отмена — наш `abort()`, а `no-speech` Chrome присылает перед `onend`:
    // оба случая обрабатывает `onend`, ошибкой они не считаются.
    if (current !== session || event.error === 'aborted' || event.error === 'no-speech') {
      return;
    }

    closeSession(snapshot.activeKey);
  };

  instance.onend = () => {
    if (recognition === instance) {
      recognition = null;
    }

    if (current !== session) {
      return;
    }

    // Браузер закрыл сеанс сам (тишина, лимит времени, разовое распознавание
    // в Safari): пока пользователь не нажал «стоп», слушаем дальше.
    clearRestart();
    restartTimer = window.setTimeout(() => {
      restartTimer = null;
      openSession(current);
    }, RESTART_DELAY);
  };

  recognition = instance;

  try {
    instance.start();
  } catch {
    // `start()` после незакрытого сеанса бросает InvalidStateError.
    if (current === session) {
      closeSession(snapshot.activeKey);
    }

    return;
  }

  // Тишина до первой фразы тоже считается: передерживать микрофон незачем.
  touchSilence(current);
}

/**
 * Включает микрофон для поля `key` и отдаёт распознанные фразы в `handleText`.
 * Готовый текст приходит по частям: каждое законченное предложение отдельно.
 */
export function startDictation(
  key: string,
  languageCode: string,
  handleText: (text: string) => void,
): void {
  if (!SUPPORTED) {
    return;
  }

  stopDictation();
  // Одновременно говорить и слушать бессмысленно: голос из динамика попадёт
  // в микрофон и распознается как речь.
  stopSpeech();

  language = speechLanguage(languageCode);
  onText = handleText;
  update({ activeKey: key, errorKey: null });

  openSession(session);
}

/** Выключает микрофон; повторный вызов безопасен. */
export function stopDictation(): void {
  if (snapshot.activeKey === null && recognition === null) {
    return;
  }

  closeSession();
}

/** Повторное нажатие на ту же кнопку выключает микрофон. */
export function toggleDictation(
  key: string,
  languageCode: string,
  handleText: (text: string) => void,
): void {
  if (snapshot.activeKey === key) {
    stopDictation();
    return;
  }

  startDictation(key, languageCode, handleText);
}
