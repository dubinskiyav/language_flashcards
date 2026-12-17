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
import { ApiError } from '@/src/api/http';
import type { Module } from '@/src/api/types';
import { useAuth } from '@/src/auth/AuthContext';
import { ModuleListItem } from '@/src/components/ModuleListItem';
import { listModules } from '@/src/db/modules.repo';
import { useLocalDataRevision } from '@/src/db/revision';
import { useI18n } from '@/src/i18n/I18nContext';
import { filterModulesByTitle, useModulesFilter } from '@/src/modules/filter';
import { syncModulesFromServer } from '@/src/sync/modules.sync';
import { showGlobalToast } from '@/src/toast/toastEvents';
import { describeError } from '@/src/utils/errors';

export default function ModulesScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { status } = useAuth();
  const { t } = useI18n();
  const router = useRouter();

  /** `null` — локальная база ещё не прочитана. */
  const [modules, setModules] = useState<Module[] | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const loadFromCache = useCallback(async () => {
    try {
      setModules(await listModules());
    } catch {
      setModules([]);
      showGlobalToast(t('modules.localReadError'));
    }
  }, [t]);

  /**
   * Фоновая сверка с сервером. Сбой не блокирует работу: список уже показан
   * из SQLite, а о недоступности сервера сообщает тост. Отказ сессии (`401`)
   * тостом не озвучиваем — это не сетевая ошибка, а конец сессии: студент
   * просто увидит приглашение войти.
   */
  const sync = useCallback(async () => {
    setIsSyncing(true);

    try {
      const outcome = await syncModulesFromServer();

      if (!outcome.ok && !(outcome.error instanceof ApiError && outcome.error.status === 401)) {
        showGlobalToast(describeError(outcome.error, t('modules.refreshError')));
      }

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

  // Затем — фоновая сверка с сервером: при старте (сессия есть, даже без сети)
  // и после входа.
  useEffect(() => {
    if (status !== 'authenticated') {
      return undefined;
    }

    // Старт сверки откладываем на следующий тик: `sync()` сразу включает спиннер,
    // а синхронный setState внутри эффекта вызывает лишний каскадный рендер.
    const timer = setTimeout(() => void sync(), 0);

    return () => clearTimeout(timer);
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

  const isAnonymous = status === 'anonymous';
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
        isAnonymous ? undefined : (
          <RefreshControl
            refreshing={isSyncing || status === 'loading'}
            onRefresh={() => void sync()}
            tintColor={colors.muted}
          />
        )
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
              {isAnonymous ? t('auth.guestTitle') : t('modules.emptyTitle')}
            </Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              {isAnonymous ? t('modules.guestText') : t('modules.pullToRefresh')}
            </Text>
            {isAnonymous && (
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
});

