/** Параметры пейсера прогресса. */
export interface ProgressPacerOptions {
  /** Сколько всего делений у полоски прогресса. */
  totalSteps: number;
  /** За сколько миллисекунд должны заполниться деления после `freeSteps`. */
  minDurationMs: number;
  /** Первые деления без задержки: они означают уже полученный ответ сервера. */
  freeSteps?: number;
}

/**
 * Растягивает заполнение прогресса на `minDurationMs`: шаг `k` наступает не
 * раньше, чем через `minDurationMs * (k - freeSteps) / (totalSteps - freeSteps)`
 * от первого шага.
 *
 * Так быстрый сервер не превращает загрузку в «мигнувшую» полоску, а медленный
 * ничего не ждёт: реальная работа и так занимает больше времени. Первые
 * `freeSteps` делений не задерживаются — это мгновенные события вроде «список
 * получен», растягивать их незачем.
 *
 * Возвращает функцию `step → Promise<void>`: её нужно дождаться перед тем, как
 * сообщить экрану о заполнении деления.
 */
export function createProgressPacer(options: ProgressPacerOptions): (step: number) => Promise<void> {
  const freeSteps = options.freeSteps ?? 0;
  const pacedSteps = Math.max(options.totalSteps - freeSteps, 0);
  const startedAt = Date.now();
  let lastStep = 0;

  return async (step: number): Promise<void> => {
    const target = Math.min(Math.max(step, 0), options.totalSteps);

    // Прогресс только растёт: повторные и «отставшие» шаги ничего не делают.
    if (target <= lastStep) {
      return;
    }

    lastStep = target;

    if (pacedSteps === 0 || target <= freeSteps) {
      return;
    }

    const targetTime = startedAt + (options.minDurationMs * (target - freeSteps)) / pacedSteps;
    const wait = targetTime - Date.now();

    if (wait > 0) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, wait);
      });
    }
  };
}
