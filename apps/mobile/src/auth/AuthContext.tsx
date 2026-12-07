import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import {
  fetchMe,
  login as loginRequest,
  logout as logoutRequest,
  updateProfile,
} from '@/src/api/auth';
import { ApiError, refreshSession, setSessionExpiredHandler } from '@/src/api/http';
import type { LoginRequest, Student, UpdateStudentRequest } from '@/src/api/types';

/**
 * `loading` — идёт восстановление сессии при старте (refresh-токен → /auth/refresh),
 * `unavailable` — сервер не ответил, но refresh-токен сохранён (можно повторить),
 * `guest` — сессии нет, `authenticated` — студент загружен с сервера.
 */
export type AuthStatus = 'loading' | 'guest' | 'authenticated' | 'unavailable';

interface AuthContextValue {
  status: AuthStatus;
  student: Student | null;
  signIn: (input: LoginRequest) => Promise<void>;
  signOut: () => Promise<void>;
  /** Частичное обновление профиля; обновлённый студент сразу попадает в контекст. */
  updateStudent: (input: UpdateStudentRequest) => Promise<void>;
  /** Повторная попытка восстановить сессию после `unavailable`. */
  retryRestore: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [student, setStudent] = useState<Student | null>(null);
  const mountedRef = useRef(true);

  /**
   * Восстановление сессии: обмен refresh-токена, затем загрузка профиля.
   * Сеть и 5xx не считаются выходом — refresh-токен остаётся на устройстве,
   * статус становится `unavailable`, и попытку можно повторить.
   */
  const restore = useCallback(async () => {
    const outcome = await refreshSession();

    if (!mountedRef.current) {
      return;
    }

    if (outcome === 'unavailable') {
      setStatus('unavailable');
      return;
    }

    if (outcome !== 'ok') {
      setStudent(null);
      setStatus('guest');
      return;
    }

    try {
      const me = await fetchMe();

      if (mountedRef.current) {
        setStudent(me);
        setStatus('authenticated');
      }
    } catch (error) {
      if (!mountedRef.current) {
        return;
      }

      // Токен только что обменяли, значит сессия жива: сетевую ошибку и ответ
      // сервера показываем как `unavailable`, а не как разлогин.
      if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) {
        setStatus('unavailable');
        return;
      }

      setStudent(null);
      setStatus('guest');
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    setSessionExpiredHandler(() => {
      if (mountedRef.current) {
        setStudent(null);
        setStatus('guest');
      }
    });

    void (async () => {
      await restore();
    })();

    return () => {
      mountedRef.current = false;
      setSessionExpiredHandler(null);
    };
  }, [restore]);

  const retryRestore = useCallback(() => {
    // Статус `loading` до начала обмена: экран показывает индикатор, а не
    // сообщение об ошибке (сам `restore` меняет состояние только после ответа).
    setStatus('loading');
    void restore();
  }, [restore]);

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

  const updateStudent = useCallback(async (input: UpdateStudentRequest) => {
    setStudent(await updateProfile(input));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, student, signIn, signOut, updateStudent, retryRestore }),
    [status, student, signIn, signOut, updateStudent, retryRestore],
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
