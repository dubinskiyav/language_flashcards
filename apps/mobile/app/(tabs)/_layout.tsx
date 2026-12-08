import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useAuth } from '@/src/auth/AuthContext';
import { Avatar } from '@/src/components/Avatar';
import { ModulesFilterField } from '@/src/components/ModulesFilterField';
import { useI18n } from '@/src/i18n/I18nContext';
import { StudyTabBar } from '@/src/study/StudyTabBar';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { student } = useAuth();
  const { t } = useI18n();
  const avatarLabel = student === null ? null : (student.nickname ?? student.login);

  return (
    <Tabs
      // Системная кнопка «назад» возвращает на ту вкладку, откуда пришли
      // (например, из «Помощи» — на экран изучения), а не на первую вкладку.
      backBehavior="history"
      tabBar={(props) => <StudyTabBar {...props} />}
      screenOptions={{
        tabBarActiveTintColor: colors.tint,
        tabBarInactiveTintColor: colors.tabIconDefault,
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: { color: colors.text },
        headerShadowVisible: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.modules'),
          // Фильтр списка — справа в той же строке, что и заголовок экрана.
          headerRight: () => <ModulesFilterField />,
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'rectangle.stack', android: 'style', web: 'style' }}
              tintColor={color}
              size={26}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="help"
        options={{
          title: t('nav.help'),
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'questionmark.circle', android: 'help', web: 'help' }}
              tintColor={color}
              size={26}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('nav.settings'),
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
              tintColor={color}
              size={26}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('profile.title'),
          tabBarIcon: ({ color }) => <Avatar label={avatarLabel} tintColor={color} />,
        }}
      />
      {/* Экран изучения живёт внутри вкладок, чтобы нижнее меню было видно всегда.
          Кнопку вкладки скрываем стилем: `href: null` отключает навигацию на экран. */}
      <Tabs.Screen
        name="study/[moduleId]"
        options={{
          title: t('study.title'),
          headerShown: false,
          tabBarItemStyle: { display: 'none' },
        }}
      />
    </Tabs>
  );
}

