import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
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
import { useI18n } from '@/src/i18n/I18nContext';
import type { I18nContextValue } from '@/src/i18n/I18nContext';
import { UI_LOCALES } from '@/src/i18n/translations';
import type { UiLocale } from '@/src/i18n/translations';
import { readWritingEnabled, storeWritingEnabled } from '@/src/study/settings';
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
function describeImagesDownload(
  result: CardImagesDownloadResult,
  t: I18nContextValue['t'],
): string {
  if (result.failed > 0) {
    return t('settings.imagesFailed', { count: result.failed });
  }

  if (result.downloaded === 0) {
    return t('settings.imagesUpToDate');
  }

  return t('settings.imagesDownloaded', { count: result.downloaded });
}

/**
 * Настройки устройства: скачать все модули и карточки для офлайн-изучения и
 * стереть локальные данные. И то, и другое касается только этого устройства:
 * сервер и веб-версия не меняются.
 */
export default function SettingsScreen() {
  const colors = Colors[useColorScheme()];
  const { status } = useAuth();
  const { t, locale, setLocale } = useI18n();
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
  /** Режим «Письмо»: поле ввода под карточкой на экране изучения. */
  const [writingEnabled, setWritingEnabled] = useState(false);

  const toastRef = useRef<ToastHandle>(null);

  // Выбор хранится на устройстве в `app_flag`, поэтому читаем его из SQLite.
  useEffect(() => {
    let cancelled = false;

    void readWritingEnabled()
      .catch(() => false)
      .then((value) => {
        if (!cancelled) {
          setWritingEnabled(value);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /** Переключает режим «Письмо»: поле на экране изучения появится при возврате к нему. */
  const toggleWriting = () => {
    const next = !writingEnabled;

    setWritingEnabled(next);
    // Ошибка записи не мешает переключить чекбокс: выбор проживёт до выхода.
    void storeWritingEnabled(next).catch(() => {});
  };

  const isAnonymous = status === 'anonymous';
  /** Скачивание — серверная операция: без сети она просто сообщит об ошибке тостом. */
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
        toastRef.current?.show(describeError(outcome.error, t('settings.downloadError')));
        return;
      }

      toastRef.current?.show(t('settings.downloaded'));

      if (!withImages) {
        return;
      }

      setIsDownloadingImages(true);

      const result = await prefetchCardImages(await listAllCardFileIds(), {
        onProgress: setImagesFilled,
      });

      toastRef.current?.show(describeImagesDownload(result, t));
    } catch (error) {
      toastRef.current?.show(describeError(error, t('settings.downloadError')));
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
      toastRef.current?.show(describeError(error, t('settings.deleteError')));
      setIsDeleting(false);
      return;
    }

    // Файлы лежат вне базы: если база уже очищена, неудача с файлами — не повод
    // сообщать, что ничего не удалилось.
    try {
      if (withImages) {
        deleteAllCardImages();
      }

      toastRef.current?.show(t(withImages ? 'settings.deletedAll' : 'settings.deleted'));
    } catch {
      toastRef.current?.show(t('settings.deletedImagesFailed'));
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
      title: t('settings.downloadConfirmTitle'),
      message: withImages
        ? t('settings.downloadConfirmWithImages')
        : t('settings.downloadConfirmWithoutImages'),
      confirmText: t('settings.downloadConfirmYes'),
      onConfirm: () => void handleDownload(),
    });
  };

  /** Кнопка удаления: спрашиваем подтверждение — вернуть прогресс не получится. */
  const askDelete = () => {
    if (isBusy) {
      return;
    }

    confirmAction({
      title: t('settings.deleteConfirmTitle'),
      message: withImages
        ? t('settings.deleteConfirmWithImages')
        : t('settings.deleteConfirmWithoutImages'),
      confirmText: t('common.delete'),
      destructive: true,
      onConfirm: () => void handleDelete(),
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        <Section title={t('settings.languageSection')}>
          <Text style={[styles.hint, { color: colors.muted }]}>{t('settings.languageHint')}</Text>

          {UI_LOCALES.map((option: { code: UiLocale; label: string }) => {
            const selected = option.code === locale;

            return (
              <Pressable
                key={option.code}
                onPress={() => setLocale(option.code)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.checkboxRow, { opacity: pressed ? 0.6 : 1 }]}>
                <View
                  style={[
                    styles.checkbox,
                    {
                      borderColor: selected ? colors.tint : colors.muted,
                      backgroundColor: selected ? colors.tint : 'transparent',
                    },
                  ]}>
                  {selected && (
                    <SymbolView
                      name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                      tintColor={colors.background}
                      size={14}
                    />
                  )}
                </View>
                <Text style={[styles.checkboxLabel, { color: colors.text }]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </Section>

        <Section title={t('settings.studySection')}>
          <Pressable
            onPress={toggleWriting}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: writingEnabled }}
            style={({ pressed }) => [styles.checkboxRow, { opacity: pressed ? 0.6 : 1 }]}>
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: writingEnabled ? colors.tint : colors.muted,
                  backgroundColor: writingEnabled ? colors.tint : 'transparent',
                },
              ]}>
              {writingEnabled && (
                <SymbolView
                  name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                  tintColor={colors.background}
                  size={14}
                />
              )}
            </View>
            <Text style={[styles.checkboxLabel, { color: colors.text }]}>
              {t('study.writing')}
            </Text>
          </Pressable>

          <Text style={[styles.hint, { color: colors.muted }]}>{t('study.writingHint')}</Text>
        </Section>

        <Section title={t('settings.dataSection')}>
          <Text style={[styles.text, { color: colors.text }]}>
            {isAnonymous ? t('settings.guestText') : t('settings.downloadHint')}
          </Text>

          {isAnonymous ? (
            <Pressable
              onPress={() => router.push('/login')}
              style={({ pressed }) => [
                styles.action,
                { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 },
              ]}>
              <Text style={[styles.actionText, { color: colors.background }]}>{t('nav.login')}</Text>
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
                      ? t('settings.downloadingImages')
                      : t('settings.downloadingData')}
                  </Text>
                </View>
              ) : (
                <Text style={[styles.actionText, { color: colors.background }]}>
                  {t('settings.downloadButton')}
                </Text>
              )}
            </Pressable>
          )}

          {isDownloading && (
            <StepsProgress
              filled={isDownloadingImages ? imagesFilled : downloadFilled}
              label={isDownloadingImages ? t('settings.imagesLabel') : t('settings.dataLabel')}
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
            <Text style={[styles.checkboxLabel, { color: colors.text }]}>
              {t('settings.withImages')}
            </Text>
          </Pressable>

          <Text style={[styles.hint, { color: colors.muted }]}>{t('settings.withImagesHint')}</Text>
        </Section>

        <Section title={t('settings.deleteSection')}>
          <Text style={[styles.text, { color: colors.text }]}>{t('settings.deleteText')}</Text>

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
              <Text style={[styles.actionText, { color: colors.danger }]}>
                {t('settings.deleteButton')}
              </Text>
            )}
          </Pressable>

          <Text style={[styles.hint, { color: colors.muted }]}>
            {withImages ? t('settings.deleteHintWithImages') : t('settings.deleteHintKeepImages')}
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
