import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import type { Module } from '@/src/api/types';
import { useAuth } from '@/src/auth/AuthContext';
import { ModuleListItem } from '@/src/components/ModuleListItem';
import { listModules } from '@/src/db/modules.repo';
import { useLocalDataRevision } from '@/src/db/revision';
import { useI18n } from '@/src/i18n/I18nContext';
import { filterModulesByTitle, useModulesFilter } from '@/src/modules/filter';
import { syncModulesFromServer } from '@/src/sync/modules.sync';
import { describeError } from '@/src/utils/errors';

export default function ModulesScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { status, retryRestore } = useAuth();
  const { t } = useI18n();
  const router = useRouter();

  /** `null` — локальная база ещё не прочитана. */
  const [modules, setModules] = useState<Module[] | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFromCache = useCallback(async () => {
    try {
      setModules(await listModules());
    } catch {
      setModules([]);
      setError(t('modules.localReadError'));
    }
  }, [t]);

  const sync = useCallback(async () => {
    setIsSyncing(true);

    try {
      const outcome = await syncModulesFromServer();
      setError(outcome.ok ? null : describeError(outcome.error, t('modules.refreshError')));
      await loadFromCache();
    } finally {
      setIsSyncing(false);
    }
  }, [loadFromCache, t]);

  // Сначала показываем локальные данные, даже если сети нет. Перечитываем их
  // и при каждом возвращении на экран: ответы на карточки меняют прогресс
  // только в SQLite, а список остаётся смонтированным.
  useFocusEffect(
    useCallback(() => {
      void loadFromCache();
    }, [loadFromCache]),
  );

  // Затем — фоновая сверка с сервером: после восстановления сессии и после входа.
  useEffect(() => {
    if (status !== 'authenticated') {
      return;
    }

    void sync();
  }, [status, sync]);

  const dataRevision = useLocalDataRevision();
  /** Версия данных, которую список уже показал. */
  const shownDataRevisionRef = useRef(dataRevision);

  // Данные на устройстве стёрли или скачали заново в настройках — перечитываем
  // SQLite сами: иначе список показывал бы старое до pull-to-refresh.
  useEffect(() => {
    if (shownDataRevisionRef.current === dataRevision) {
      return;
    }

    shownDataRevisionRef.current = dataRevision;
    void loadFromCache();
  }, [dataRevision, loadFromCache]);

  const isGuest = status === 'guest';
  /** Сессия, возможно, жива, но сервер не ответил: данные локальные, нужен повтор. */
  const isOffline = status === 'unavailable';
  const isLoading = modules === null;

  // Фильтр набирается в заголовке экрана; он запоминается на устройстве.
  const filter = useModulesFilter();
  const visibleModules = useMemo(
    () => filterModulesByTitle(modules ?? [], filter),
    [modules, filter],
  );
  /** Модули есть, но ни один не попал под фильтр — это не «модулей нет». */
  const nothingFound = modules !== null && modules.length > 0 && visibleModules.length === 0;

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={
        modules !== null && visibleModules.length === 0 ? styles.emptyContent : undefined
      }
      data={visibleModules}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ModuleListItem module={item} />}
      refreshControl={
        isGuest ? undefined : (
          <RefreshControl
            refreshing={isSyncing || status === 'loading'}
            onRefresh={() => {
              if (isOffline) {
                retryRestore();
                return;
              }

              void sync();
            }}
            tintColor={colors.muted}
          />
        )
      }
      ListHeaderComponent={
        isOffline ? (
          <View style={[styles.errorBanner, { backgroundColor: colors.surface }]}>
            <Text style={[styles.errorText, { color: colors.text }]}>{t('auth.offlineTitle')}</Text>
            <Pressable onPress={retryRestore} hitSlop={8}>
              <Text style={[styles.retryText, { color: colors.tint }]}>{t('common.retry')}</Text>
            </Pressable>
          </View>
        ) : error !== null && !isGuest ? (
          <View style={[styles.errorBanner, { backgroundColor: colors.surface }]}>
            <Text style={[styles.errorText, { color: colors.text }]}>{error}</Text>
            <Pressable onPress={() => void sync()} hitSlop={8}>
              <Text style={[styles.retryText, { color: colors.tint }]}>{t('common.retry')}</Text>
            </Pressable>
          </View>
        ) : undefined
      }
      ListEmptyComponent={
        isLoading ? (
          <ActivityIndicator color={colors.tint} />
        ) : nothingFound ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.muted }]}>
              {t('modules.notFound')}
            </Text>
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {isGuest
                ? t('auth.guestTitle')
                : isOffline
                  ? t('auth.offlineTitle')
                  : t('modules.emptyTitle')}
            </Text>
            {/* При недоступном сервере подсказку не дублируем: заголовок выше уже
                говорит «Нет связи с сервером», ниже — кнопка «Повторить». */}
            {!isOffline && (
              <Text style={[styles.emptyText, { color: colors.muted }]}>
                {isGuest ? t('modules.guestText') : t('modules.pullToRefresh')}
              </Text>
            )}
            {isOffline && (
              <Pressable
                onPress={retryRestore}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 },
                ]}>
                <Text style={[styles.buttonText, { color: colors.background }]}>
                  {t('common.retry')}
                </Text>
              </Pressable>
            )}
            {isGuest && (
              <Pressable
                onPress={() => router.push('/login')}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 },
                ]}>
                <Text style={[styles.buttonText, { color: colors.background }]}>
                  {t('nav.login')}
                </Text>
              </Pressable>
            )}
          </View>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  emptyContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  button: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    margin: 16,
    padding: 12,
    borderRadius: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 14,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

