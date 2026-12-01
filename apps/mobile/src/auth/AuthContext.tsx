import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { fetchMe, login as loginRequest, logout as logoutRequest } from '@/src/api/auth';
import { refreshSession, setSessionExpiredHandler } from '@/src/api/http';
import type { LoginRequest, Student } from '@/src/api/types';

/**
 * `loading` — идёт восстановление сессии при старте (refresh-токен → /auth/refresh),
 * `guest` — сессии нет, `authenticated` — студент загружен с сервера.
 */
export type AuthStatus = 'loading' | 'guest' | 'authenticated';

interface AuthContextValue {
  status: AuthStatus;
  student: Student | null;
  signIn: (input: LoginRequest) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [student, setStudent] = useState<Student | null>(null);

  useEffect(() => {
    let cancelled = false;

    setSessionExpiredHandler(() => {
      if (!cancelled) {
        setStudent(null);
        setStatus('guest');
      }
    });

    void (async () => {
      const refreshed = await refreshSession();

      if (!refreshed) {
        if (!cancelled) {
          setStatus('guest');
        }

        return;
      }

      try {
        const me = await fetchMe();

        if (!cancelled) {
          setStudent(me);
          setStatus('authenticated');
        }
      } catch {
        if (!cancelled) {
          setStudent(null);
          setStatus('guest');
        }
      }
    })();

    return () => {
      cancelled = true;
      setSessionExpiredHandler(null);
    };
  }, []);

  const signIn = useCallback(async (input: LoginRequest) => {
    const response = await loginRequest(input);
    setStudent(response.student);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    await logoutRequest();
    setStudent(null);
    setStatus('guest');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, student, signIn, signOut }),
    [status, student, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);

  if (value === null) {
    throw new Error('useAuth вызван вне AuthProvider');
  }

  return value;
}
