import { BottomTabBar, type BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { requestStudyCardsRefresh, requestStudyProgressReset } from '@/src/study/studyEvents';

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
  const activeRoute = props.state.routes[props.state.index];
  const showActions = activeRoute !== undefined && isStudyRoute(activeRoute.name);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {showActions && (
        <View style={[styles.actions, { borderTopColor: colors.border }]}>
          <Pressable
            onPress={requestStudyProgressReset}
            style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={styles.resetText}>Очистить прогресс</Text>
          </Pressable>

          <Pressable
            onPress={requestStudyCardsRefresh}
            style={({ pressed }) => [
              styles.action,
              styles.actionDivider,
              { borderLeftColor: colors.border, opacity: pressed ? 0.6 : 1 },
            ]}>
            <Text style={[styles.refreshText, { color: colors.tint }]}>Перечитать с сервера</Text>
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
