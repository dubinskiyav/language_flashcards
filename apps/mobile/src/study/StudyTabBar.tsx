import { BottomTabBar, type BottomTabBarProps } from 'expo-router/tabs';
import { useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useI18n } from '@/src/i18n/I18nContext';
import {
  isStudyCardsRefreshing,
  isStudyShowBackFirst,
  onStudyCardsRefreshingChange,
  onStudyShowBackFirstChange,
  requestStudyCardsRefresh,
  requestStudyProgressReset,
  requestStudyProgressSend,
  requestStudyShowBackFirstToggle,
} from '@/src/study/studyEvents';

/** Кнопки действий показываем только на экране изучения модуля. */
function isStudyRoute(routeName: string): boolean {
  return routeName.startsWith('study/');
}

/**
 * Нижнее меню приложения. На экране изучения над вкладками добавляются кнопки
 * «Начать заново», «Перечитать с сервера», «Отправить прогресс» и «Обратная
 * сторона»: экран сам очищает прогресс открытого модуля, скачивает карточки
 * заново, выгружает прогресс на сервер или переключает сторону, с которой
 * начинается карточка.
 */
export function StudyTabBar(props: BottomTabBarProps) {
  const colors = Colors[useColorScheme()];
  const { t } = useI18n();
  const activeRoute = props.state.routes[props.state.index];
  const showActions = activeRoute !== undefined && isStudyRoute(activeRoute.name);
  /** Перечитывание идёт: кнопка подписана на состояние экрана изучения. */
  const refreshing = useSyncExternalStore(onStudyCardsRefreshingChange, isStudyCardsRefreshing);
  /**
   * Залипла ли «Обратная сторона»: состояние тоже знает экран изучения. `null` —
   * про открытый модуль ещё ничего не известно, кнопку рисуем отжатой.
   */
  const showBackFirst = useSyncExternalStore(onStudyShowBackFirstChange, isStudyShowBackFirst);
  const sideActive = showBackFirst === true;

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
            <Text style={[styles.serverText, { color: colors.tint }]}>
              {refreshing ? t('study.refreshing') : t('study.refreshFromServer')}
            </Text>
          </Pressable>

          {/* Выгрузка идёт в фоне: кнопка не меняет вид и не блокируется. */}
          <Pressable
            onPress={requestStudyProgressSend}
            style={({ pressed }) => [
              styles.action,
              styles.actionDivider,
              { borderLeftColor: colors.border, opacity: pressed ? 0.6 : 1 },
            ]}>
            <Text style={[styles.serverText, { color: colors.tint }]}>
              {t('study.sendProgress')}
            </Text>
          </Pressable>

          {/* Залипающая кнопка: нажатое состояние остаётся до повторного нажатия
              и переживает перезапуск приложения (флаг модуля в SQLite). */}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: sideActive }}
            accessibilityLabel={t('study.showBackFirstHint')}
            onPress={requestStudyShowBackFirstToggle}
            style={({ pressed }) => [
              styles.action,
              styles.actionDivider,
              { borderLeftColor: colors.border, opacity: pressed ? 0.6 : 1 },
            ]}>
            <Text
              style={[
                styles.sideText,
                sideActive
                  ? [
                      styles.sideTextActive,
                      { backgroundColor: colors.tint, color: colors.background },
                    ]
                  : { color: colors.text },
              ]}>
              {t('study.showBackFirst')}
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
    paddingVertical: 4,
  },
  actionDivider: {
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  /* Кнопок в ряду четыре: подписи переносятся по словам, а не обрезаются. */
  resetText: {
    color: '#ff3b30',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 16,
    textAlign: 'center',
  },
  serverText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 16,
    textAlign: 'center',
  },
  /* «Обратная сторона»: в нажатом состоянии подпись превращается в залитую
     плашку акцентного цвета с инверсией текста — синие подписи соседних
     серверных кнопок больше не путают. */
  sideText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 16,
    textAlign: 'center',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  sideTextActive: {
    fontWeight: '700',
  },
});
