import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { FALLBACK_LANGUAGES, fetchLanguages } from '@/src/api/languages';
import type { Language } from '@/src/api/languages';
import { useAuth } from '@/src/auth/AuthContext';
import { useI18n } from '@/src/i18n/I18nContext';
import { describeError } from '@/src/utils/errors';

/** Ограничения те же, что в `POST /auth/register` (RegisterDto). */
const LOGIN_PATTERN = /^[A-Za-z0-9_.-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Регистрация повторяет веб-форму: логин, email, пароль, необязательный ник и
 * пара языков по умолчанию. Сервер сразу выдаёт токены, поэтому после
 * создания аккаунта студент уже в приложении; неподтверждённый email
 * напоминает баннер в профиле.
 */
export default function RegisterScreen() {
  const colors = Colors[useColorScheme()];
  const router = useRouter();
  const { signUp } = useAuth();
  const { t } = useI18n();

  const [loginValue, setLoginValue] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [nickname, setNickname] = useState('');
  const [sourceLanguageCode, setSourceLanguageCode] = useState('ru');
  const [targetLanguageCode, setTargetLanguageCode] = useState('en');
  const [languages, setLanguages] = useState<readonly Language[]>(FALLBACK_LANGUAGES);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Справочник языков публичный; без сети остаётся стартовый набор.
  useEffect(() => {
    let cancelled = false;

    void fetchLanguages()
      .then((list) => {
        if (!cancelled && Array.isArray(list) && list.length > 0) {
          setLanguages(list);
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  const close = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  };

  /** Языки пары не могут совпадать: второй переключается на прежний первый. */
  const changeSource = (next: string) => {
    if (next === targetLanguageCode) {
      setTargetLanguageCode(sourceLanguageCode);
    }

    setSourceLanguageCode(next);
  };

  const changeTarget = (next: string) => {
    if (next === sourceLanguageCode) {
      setSourceLanguageCode(targetLanguageCode);
    }

    setTargetLanguageCode(next);
  };

  const submit = async () => {
    if (pending) {
      return;
    }

    const login = loginValue.trim();
    const trimmedEmail = email.trim();

    if (login.length < 3 || login.length > 64 || !LOGIN_PATTERN.test(login)) {
      setError(t('register.loginHint'));
      return;
    }

    if (trimmedEmail.length > 254 || !EMAIL_PATTERN.test(trimmedEmail)) {
      setError(t('register.emailInvalid'));
      return;
    }

    if (password.length < 8 || password.length > 128) {
      setError(t('register.passwordHint'));
      return;
    }

    setPending(true);
    setError(null);

    try {
      const trimmedNickname = nickname.trim();
      await signUp({
        login,
        email: trimmedEmail,
        password,
        nickname: trimmedNickname.length === 0 ? null : trimmedNickname,
        sourceLanguageCode,
        targetLanguageCode,
      });
      close();
    } catch (caught) {
      setError(describeError(caught, t('register.error')));
    } finally {
      setPending(false);
    }
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border },
  ];

  const renderLanguages = (title: string, value: string, onSelect: (code: string) => void) => (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{title}</Text>
      <View style={styles.chips}>
        {languages.map((language) => {
          const selected = language.code === value;

          return (
            <Pressable
              key={language.code}
              onPress={() => onSelect(language.code)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? colors.tint : colors.surface,
                  borderColor: selected ? colors.tint : colors.border,
                },
              ]}>
              <Text
                style={[styles.chipText, { color: selected ? colors.background : colors.text }]}>
                {`${language.nameNative} (${language.code})`}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    // `behavior` нужен на обеих платформах: в edge-to-edge на Android окно под
    // клавиатуру не сжимается, и без него клавиатура накрывает поля формы.
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior="padding">
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: colors.text }]}>{t('register.title')}</Text>

        <TextInput
          value={loginValue}
          onChangeText={setLoginValue}
          placeholder={t('register.login')}
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          maxLength={64}
          returnKeyType="next"
          style={inputStyle}
        />
        <Text style={[styles.hint, { color: colors.muted }]}>{t('register.loginHint')}</Text>

        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder={t('register.emailPlaceholder')}
          placeholderTextColor={colors.muted}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          maxLength={254}
          returnKeyType="next"
          style={inputStyle}
        />
        <Text style={[styles.hint, { color: colors.muted }]}>{t('register.emailHint')}</Text>

        <View style={styles.passwordField}>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={t('register.password')}
            placeholderTextColor={colors.muted}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={128}
            returnKeyType="next"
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
        <Text style={[styles.hint, { color: colors.muted }]}>{t('register.passwordHint')}</Text>

        <Text style={[styles.label, { color: colors.text }]}>{t('register.nickname')}</Text>
        <TextInput
          value={nickname}
          onChangeText={setNickname}
          placeholder={t('register.nicknamePlaceholder')}
          placeholderTextColor={colors.muted}
          maxLength={64}
          returnKeyType="done"
          style={inputStyle}
        />
        {renderLanguages(t('register.sourceLanguage'), sourceLanguageCode, changeSource)}
        {renderLanguages(t('register.targetLanguage'), targetLanguageCode, changeTarget)}
        <Text style={[styles.hint, { color: colors.muted }]}>{t('register.pairHint')}</Text>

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
            <Text style={[styles.buttonText, { color: colors.background }]}>
              {t('register.submit')}
            </Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => router.replace('/login')}
          hitSlop={8}
          style={styles.bottomLink}>
          <Text style={[styles.bottomLinkText, { color: colors.muted }]}>
            {t('register.haveAccount')}{' '}
            <Text style={{ color: colors.tint }}>{t('register.loginLink')}</Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  title: {
    marginBottom: 4,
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
  hint: {
    fontSize: 12,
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
  field: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: {
    fontSize: 14,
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
  bottomLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  bottomLinkText: {
    fontSize: 15,
  },
});
