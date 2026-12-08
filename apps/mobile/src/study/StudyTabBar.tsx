import { BottomTabBar, type BottomTabBarProps } from 'expo-router/tabs';
import { useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useI18n } from '@/src/i18n/I18nContext';
import {
  isStudyCardsRefreshing,
  onStudyCardsRefreshingChange,
  requestStudyCardsRefresh,
  requestStudyProgressReset,
} from '@/src/study/studyEvents';

/** Кнопки действий показываем только на экране изучения модуля. */
function isStudyRoute(routeName: string): boolean {
  return routeName.startsWith('study/');
}

/**
 * Нижнее меню приложения. На экране изучения над вкладками добавляются кнопки
 * «Очистить прогресс» и «Перечитать с сервера»: экран сам очищает прогресс
 * открытого модуля или скачивает карточки заново.
 */
export function StudyTabBar(props: BottomTabBarProps) {
  const colors = Colors[useColorScheme()];
  const { t } = useI18n();
  const activeRoute = props.state.routes[props.state.index];
  const showActions = activeRoute !== undefined && isStudyRoute(activeRoute.name);
  /** Перечитывание идёт: кнопка подписана на состояние экрана изучения. */
  const refreshing = useSyncExternalStore(onStudyCardsRefreshingChange, isStudyCardsRefreshing);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {showActions && (
        <View style={[styles.actions, { borderTopColor: colors.border }]}>
          <Pressable
            onPress={requestStudyProgressReset}
            style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={styles.resetText}>{t('study.reset')}</Text>
          </Pressable>

          <Pressable
            disabled={refreshing}
            onPress={requestStudyCardsRefresh}
            style={({ pressed }) => [
              styles.action,
              styles.actionDivider,
              { borderLeftColor: colors.border, opacity: pressed || refreshing ? 0.6 : 1 },
            ]}>
            {/* Пока запрос в пути, надпись меняется: нажатие видно, даже если тост
                ещё не появился (ответ сервера может идти до таймаута). */}
            <Text style={[styles.refreshText, { color: colors.tint }]}>
              {refreshing ? t('study.refreshing') : t('study.refreshFromServer')}
            </Text>
          </Pressable>
        </View>
      )}

      <BottomTabBar {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
  },
  actions: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  action: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  actionDivider: {
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  resetText: {
    color: '#ff3b30',
    fontSize: 13,
    fontWeight: '600',
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
