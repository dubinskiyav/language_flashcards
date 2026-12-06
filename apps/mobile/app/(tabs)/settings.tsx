import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useAuth } from '@/src/auth/AuthContext';
import { StepsProgress } from '@/src/components/StepsProgress';
import { Toast } from '@/src/components/Toast';
import type { ToastHandle } from '@/src/components/Toast';
import { listAllCardFileIds } from '@/src/db/cards.repo';
import { deleteAllLocalData } from '@/src/db/maintenance.repo';
import { deleteAllCardImages, prefetchCardImages } from '@/src/files/card-images';
import type { CardImagesDownloadResult } from '@/src/files/card-images';
import { downloadAllModulesAndCards } from '@/src/sync/full.sync';
import { confirmAction } from '@/src/utils/confirm';
import { describeError } from '@/src/utils/errors';

/** Блок настроек с заголовком. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = Colors[useColorScheme()];

  return (
    <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

/** Сообщение после закачки картинок: сколько доехало и сколько нет. */
function describeImagesDownload(result: CardImagesDownloadResult): string {
  if (result.failed > 0) {
    return `Не удалось скачать изображений: ${result.failed}`;
  }

  if (result.downloaded === 0) {
    return 'Изображения уже скачаны';
  }

  return `Изображения скачаны: ${result.downloaded}`;
}

/**
 * Настройки устройства: скачать все модули и карточки для офлайн-изучения и
 * стереть локальные данные. И то, и другое касается только этого устройства:
 * сервер и веб-версия не меняются.
 */
export default function SettingsScreen() {
  const colors = Colors[useColorScheme()];
  const { status } = useAuth();
  const router = useRouter();

  /** Картинки качаются и удаляются вместе с данными, только если отмечено. */
  const [withImages, setWithImages] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  /** Загрузка перешла к картинкам — меняет текст на кнопке. */
  const [isDownloadingImages, setIsDownloadingImages] = useState(false);
  /** Заполненные деления полоски: отдельно для данных и отдельно для картинок. */
  const [downloadFilled, setDownloadFilled] = useState(0);
  const [imagesFilled, setImagesFilled] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  const toastRef = useRef<ToastHandle>(null);

  const isGuest = status === 'guest';
  const canDownload = status === 'authenticated';
  const isBusy = isDownloading || isDeleting;

  /**
   * Скачивание идёт последовательно: модули, карточки, сообщение — и только
   * потом картинки в фоне, по окончании которых приходит второе сообщение.
   * Полоска прогресса перезапускается с нуля на каждом этапе: у карточек и
   * изображений свои десять делений.
   */
  const handleDownload = async () => {
    if (isBusy || status !== 'authenticated') {
      return;
    }

    setIsDownloading(true);
    setDownloadFilled(0);
    setImagesFilled(0);

    try {
      const outcome = await downloadAllModulesAndCards({ onProgress: setDownloadFilled });

      if (!outcome.ok) {
        toastRef.current?.show(describeError(outcome.error, 'Не удалось скачать данные'));
        return;
      }

      toastRef.current?.show('Модули и карточки скачаны');

      if (!withImages) {
        return;
      }

      setIsDownloadingImages(true);

      const result = await prefetchCardImages(await listAllCardFileIds(), {
        onProgress: setImagesFilled,
      });

      toastRef.current?.show(describeImagesDownload(result));
    } catch (error) {
      toastRef.current?.show(describeError(error, 'Не удалось скачать данные'));
    } finally {
      setIsDownloadingImages(false);
      setIsDownloading(false);
    }
  };

  /** Удаляет локальные данные; отмеченные картинки на диске — вместе с ними. */
  const handleDelete = async () => {
    if (isBusy) {
      return;
    }

    setIsDeleting(true);

    try {
      await deleteAllLocalData();
    } catch (error) {
      toastRef.current?.show(describeError(error, 'Не удалось удалить данные'));
      setIsDeleting(false);
      return;
    }

    // Файлы лежат вне базы: если база уже очищена, неудача с файлами — не повод
    // сообщать, что ничего не удалилось.
    try {
      if (withImages) {
        deleteAllCardImages();
      }

      toastRef.current?.show(withImages ? 'Данные и изображения удалены' : 'Данные удалены');
    } catch {
      toastRef.current?.show('Данные удалены, изображения удалить не удалось');
    } finally {
      setIsDeleting(false);
    }
  };

  /** Кнопка загрузки: сначала подтверждение — скачивание занимает время. */
  const askDownload = () => {
    if (isBusy || !canDownload) {
      return;
    }

    confirmAction({
      title: 'Скачать данные?',
      message: withImages
        ? 'На устройство будут скачаны все модули, карточки и изображения карточек.'
        : 'На устройство будут скачаны все модули и карточки.',
      confirmText: 'Скачать',
      onConfirm: () => void handleDownload(),
    });
  };

  /** Кнопка удаления: спрашиваем подтверждение — вернуть прогресс не получится. */
  const askDelete = () => {
    if (isBusy) {
      return;
    }

    confirmAction({
      title: 'Удалить данные?',
      message: withImages
        ? 'Модули, карточки, прогресс изучения и скачанные изображения будут удалены с этого устройства.'
        : 'Модули, карточки и прогресс изучения будут удалены с этого устройства.',
      confirmText: 'Удалить',
      destructive: true,
      onConfirm: () => void handleDelete(),
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <Section title="Данные на устройстве">
          <Text style={[styles.text, { color: colors.text }]}>
            {isGuest
              ? 'Войдите, чтобы скачивать модули и карточки с сервера.'
              : 'Скачайте все модули и карточки, чтобы учиться без интернета.'}
          </Text>

          {isGuest ? (
            <Pressable
              onPress={() => router.push('/login')}
              style={({ pressed }) => [
                styles.action,
                { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 },
              ]}>
              <Text style={[styles.actionText, { color: colors.background }]}>Войти</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={askDownload}
              disabled={isBusy || !canDownload}
              style={({ pressed }) => [
                styles.action,
                {
                  backgroundColor: colors.tint,
                  opacity: pressed || isBusy || !canDownload ? 0.6 : 1,
                },
              ]}>
              {isDownloading ? (
                <View style={styles.actionContent}>
                  <ActivityIndicator color={colors.background} />
                  <Text style={[styles.actionText, { color: colors.background }]}>
                    {isDownloadingImages
                      ? 'Скачиваем изображения…'
                      : 'Скачиваем модули и карточки…'}
                  </Text>
                </View>
              ) : (
                <Text style={[styles.actionText, { color: colors.background }]}>
                  Скачать все модули и карточки
                </Text>
              )}
            </Pressable>
          )}

          {isDownloading && (
            <StepsProgress
              filled={isDownloadingImages ? imagesFilled : downloadFilled}
              label={isDownloadingImages ? 'Изображения карточек' : 'Модули и карточки'}
            />
          )}

          <Pressable
            onPress={() => setWithImages((value) => !value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: withImages }}
            style={({ pressed }) => [styles.checkboxRow, { opacity: pressed ? 0.6 : 1 }]}>
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: withImages ? colors.tint : colors.muted,
                  backgroundColor: withImages ? colors.tint : 'transparent',
                },
              ]}>
              {withImages && (
                <SymbolView
                  name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                  tintColor={colors.background}
                  size={14}
                />
              )}
            </View>
            <Text style={[styles.checkboxLabel, { color: colors.text }]}>С изображениями</Text>
          </Pressable>

          <Text style={[styles.hint, { color: colors.muted }]}>
            Изображения карточек скачиваются после карточек и хранятся на устройстве.
          </Text>
        </Section>

        <Section title="Удаление данных">
          <Text style={[styles.text, { color: colors.text }]}>
            Удаляет модули, карточки и прогресс изучения из памяти приложения. После этого данные
            можно скачать заново.
          </Text>

          <Pressable
            onPress={askDelete}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.action,
              styles.actionOutline,
              {
                backgroundColor: colors.background,
                borderColor: colors.danger,
                opacity: pressed || isBusy ? 0.6 : 1,
              },
            ]}>
            {isDeleting ? (
              <ActivityIndicator color={colors.danger} />
            ) : (
              <Text style={[styles.actionText, { color: colors.danger }]}>Удалить данные</Text>
            )}
          </Pressable>

          <Text style={[styles.hint, { color: colors.muted }]}>
            {withImages
              ? 'Скачанные изображения тоже будут удалены.'
              : 'Скачанные изображения останутся на устройстве.'}
          </Text>
        </Section>
      </ScrollView>

      <Toast ref={toastRef} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    gap: 12,
    padding: 16,
    paddingBottom: 32,
  },
  section: {
    gap: 10,
    padding: 16,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
  },
  action: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionOutline: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionText: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 32,
  },
  checkbox: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1.5,
  },
  checkboxLabel: {
    fontSize: 15,
  },
});
