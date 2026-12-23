import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useAuth } from '@/src/auth/AuthContext';
import { Avatar } from '@/src/components/Avatar';
import { useI18n } from '@/src/i18n/I18nContext';

export default function ProfileScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { status, student, signOut } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);

    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  };

  if (status === 'loading') {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.tint} />
      </View>
    );
  }

  /** Кнопка выхода: работает и без сети — сессия стирается на устройстве. */
  const signOutButton = (
    <Pressable
      onPress={() => void handleSignOut()}
      disabled={isSigningOut}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.surface,
          opacity: pressed || isSigningOut ? 0.7 : 1,
        },
      ]}>
      {isSigningOut ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <Text style={[styles.buttonText, { color: colors.text }]}>{t('nav.logout')}</Text>
      )}
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Avatar
        label={student === null ? null : (student.nickname ?? student.login)}
        size={72}
        tintColor={colors.tint}
      />

      {student === null ? (
        // Профиля в кэше нет: либо студент не вошёл, либо вошёл, но профиль
        // ещё ни разу не доехал с сервера — тогда выходить не предлагаем.
        status === 'authenticated' ? (
          <>
            <Text style={[styles.title, { color: colors.text }]}>
              {t('profile.offlineTitle')}
            </Text>
            <Text style={[styles.muted, { color: colors.muted }]}>
              {t('profile.offlineText')}
            </Text>
            {signOutButton}
          </>
        ) : (
          <>
            <Text style={[styles.title, { color: colors.text }]}>{t('auth.guestTitle')}</Text>
            <Text style={[styles.muted, { color: colors.muted }]}>
              {t('profile.guestText')}
            </Text>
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
            <Pressable
              onPress={() => router.push('/register')}
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 },
              ]}>
              <Text style={[styles.buttonText, { color: colors.text }]}>
                {t('profile.register')}
              </Text>
            </Pressable>
          </>
        )
      ) : (
        <>
          <Text style={[styles.title, { color: colors.text }]}>
            {student.nickname ?? student.login}
          </Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            {t('profile.loginLabel', { login: student.login })}
          </Text>
          <Text style={[styles.muted, { color: colors.muted }]}>{student.email}</Text>
          {student.emailVerifiedAt === null && (
            <Text style={[styles.muted, { color: colors.muted }]}>
              {t('profile.emailNotVerifiedMobile')}
            </Text>
          )}

          {signOutButton}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  title: {
    marginTop: 8,
    fontSize: 20,
    fontWeight: '600',
  },
  muted: {
    fontSize: 14,
    textAlign: 'center',
  },
  button: {
    marginTop: 12,
    minWidth: 160,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
