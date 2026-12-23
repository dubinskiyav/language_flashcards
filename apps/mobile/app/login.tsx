import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useAuth } from '@/src/auth/AuthContext';
import { useI18n } from '@/src/i18n/I18nContext';
import { describeError } from '@/src/utils/errors';

export default function LoginScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const router = useRouter();
  const { status, signIn } = useAuth();
  const { t } = useI18n();

  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const close = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  };

  const submit = async () => {
    if (pending || login.trim().length === 0 || password.length === 0) {
      return;
    }

    setPending(true);
    setError(null);

    try {
      await signIn({ login: login.trim(), password });
      close();
    } catch (caught) {
      setError(describeError(caught, t('login.error')));
    } finally {
      setPending(false);
    }
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border },
  ];

  return (
    // `behavior` нужен на обеих платформах: в edge-to-edge на Android окно под
    // клавиатуру не сжимается, и без него клавиатура накрывает поля формы.
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding">
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>{t('login.title')}</Text>

        <TextInput
          value={login}
          onChangeText={setLogin}
          placeholder={t('login.login')}
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          style={inputStyle}
        />

        <View style={styles.passwordField}>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={t('login.password')}
            placeholderTextColor={colors.muted}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
            style={[inputStyle, styles.passwordInput]}
          />
          <Pressable
            onPress={() => setShowPassword((shown) => !shown)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? t('password.hide') : t('password.show')}
            style={styles.passwordToggle}>
            <SymbolView
              name={{
                ios: showPassword ? 'eye.slash' : 'eye',
                android: showPassword ? 'visibility_off' : 'visibility',
                web: showPassword ? 'visibility_off' : 'visibility',
              }}
              tintColor={colors.muted}
              size={22}
            />
          </Pressable>
        </View>

        {error !== null && (
          <Text style={[styles.error, { color: '#d92c20' }]} role="alert">
            {error}
          </Text>
        )}

        <Pressable
          onPress={() => void submit()}
          disabled={pending}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.tint, opacity: pressed || pending ? 0.7 : 1 },
          ]}>
          {pending ? (
            <ActivityIndicator color={colors.background} />
          ) : (
            <Text style={[styles.buttonText, { color: colors.background }]}>{t('login.submit')}</Text>
          )}
        </Pressable>

        {status !== 'authenticated' && (
          <Pressable
            onPress={() => router.replace('/register')}
            hitSlop={8}
            style={styles.registerLink}>
            <Text style={[styles.registerLinkText, { color: colors.muted }]}>
              {t('login.noAccount')}{' '}
              <Text style={{ color: colors.tint }}>{t('login.registerLink')}</Text>
            </Text>
          </Pressable>
        )}

        <Pressable onPress={close} hitSlop={8} style={styles.cancel}>
          <Text style={[styles.cancelText, { color: colors.muted }]}>
            {status === 'authenticated' ? t('common.close') : t('common.cancel')}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
  },
  passwordField: {
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 44,
  },
  passwordToggle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 12,
    justifyContent: 'center',
  },
  error: {
    fontSize: 14,
  },
  button: {
    marginTop: 8,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  cancel: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  registerLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  registerLinkText: {
    fontSize: 15,
  },
  cancelText: {
    fontSize: 15,
  },
});
