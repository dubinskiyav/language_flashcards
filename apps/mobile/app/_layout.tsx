import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import 'react-native-reanimated';

import { useColorScheme } from '@/components/useColorScheme';
import { AuthProvider } from '@/src/auth/AuthContext';
import { GlobalToast } from '@/src/components/GlobalToast';
import { I18nProvider, useI18n } from '@/src/i18n/I18nContext';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

/** Навигация внутри провайдеров: заголовки берут язык из `useI18n`. */
function RootNavigator() {
  const { t } = useI18n();

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="login"
        options={{ title: t('login.title'), presentation: 'modal', headerShown: false }}
      />
      <Stack.Screen
        name="register"
        options={{ title: t('register.title'), presentation: 'modal', headerShown: false }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <AuthProvider>
      <I18nProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <View style={{ flex: 1 }}>
            <RootNavigator />
            {/* Тост вне навигации: фоновое действие сообщает о результате,
                когда своего экрана уже нет. */}
            <GlobalToast />
          </View>
          <StatusBar style="auto" />
        </ThemeProvider>
      </I18nProvider>
    </AuthProvider>
  );
}

