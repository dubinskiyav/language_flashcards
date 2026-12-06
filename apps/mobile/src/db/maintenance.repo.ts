import { getDatabase } from './client';
import { bumpLocalDataRevision } from './revision';
import { enqueueWrite } from './write-queue';

/**
 * Удаляет все локальные данные приложения: модули, карточки, прогресс изучения
 * и флаги устройства («что уже переснято»). После этого приложение снова
 * выглядит как только что установленное: модули появятся после обновления
 * списка или полной загрузки с сервера из настроек.
 */
export async function deleteAllLocalData(): Promise<void> {
  await enqueueWrite(async () => {
    const database = await getDatabase();

    await database.withTransactionAsync(async () => {
      await database.runAsync('DELETE FROM card_progress');
      await database.runAsync('DELETE FROM card');
      await database.runAsync('DELETE FROM module');
      await database.runAsync('DELETE FROM app_flag');
    });
  });

  // Список модулей и открытый модуль держат данные в состоянии экрана:
  // без этого сигнала они показывали бы стёртое до ручного обновления.
  bumpLocalDataRevision();
}
