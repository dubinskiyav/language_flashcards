import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import {
  fetchMe,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  updateProfile,
} from '@/src/api/auth';
import {
  ApiError,
  getStoredRefreshToken,
  refreshSession,
  setSessionExpiredHandler,
} from '@/src/api/http';
import type {
  LoginRequest,
  RegisterRequest,
  Student,
  UpdateStudentRequest,
} from '@/src/api/types';
import {
  readCachedStudent,
  readLocalDataOwnerId,
  storeCachedStudent,
  storeLocalDataOwnerId,
} from '@/src/auth/sessionStorage';
import { deleteAllLocalData } from '@/src/db/maintenance.repo';
import { deleteAllCardImages } from '@/src/files/card-images';

/**
 * `loading` — читаем сессию с устройства (почти мгновенно),
 * `anonymous` — сессии нет (свежая установка, вышли, сервер отказал),
 * `authenticated` — refresh-токен на устройстве есть: студент вошёл, и это
 * не зависит от сети. Обмен токена и загрузка профиля идут в фоне.
 */
export type AuthStatus = 'loading' | 'anonymous' | 'authenticated';

interface AuthContextValue {
  status: AuthStatus;
  student: Student | null;
  signIn: (input: LoginRequest) => Promise<void>;
  /** Регистрация нового студента: сервер сразу выдаёт токены, вход продолжается. */
  signUp: (input: RegisterRequest) => Promise<void>;
  signOut: () => Promise<void>;
  /** Частичное обновление профиля; обновлённый студент сразу попадает в контекст. */
  updateStudent: (input: UpdateStudentRequest) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [student, setStudent] = useState<Student | null>(null);
  const mountedRef = useRef(true);

  /**
   * Запоминает профиль на устройстве. Если локальные данные принадлежат
   * другому студенту, они стираются: карточки и прогресс прежнего пользователя
   * не должны достаться новому. Свои данные после выхода сохраняются — экран
   * изучения просто закрыт, пока снова не войдёшь.
   */
  const acceptStudent = useCallback(async (next: Student) => {
    const ownerId = await readLocalDataOwnerId();

    if (ownerId !== null && ownerId !== next.id) {
      try {
        await deleteAllLocalData();
        deleteAllCardImages();
      } catch {
        // Не удалось стереть данные прошлого пользователя — владелец останется
        // прежним, и при следующем входе попытка повторится.
        await storeCachedStudent(next);

        if (mountedRef.current) {
          setStudent(next);
        }

        return;
      }
    }

    await storeLocalDataOwnerId(next.id);
    await storeCachedStudent(next);

    if (mountedRef.current) {
      setStudent(next);
    }
  }, []);

  /** Забывает локальную сессию, оставляя данные на устройстве. */
  const forgetStudent = useCallback(async () => {
    await storeCachedStudent(null);

    if (mountedRef.current) {
      setStudent(null);
      setStatus('anonymous');
    }
  }, []);

  /**
   * Восстановление сессии при старте. Наличие refresh-токена сразу делает
   * студента вошедшим — интерфейс работает с SQLite и кэшем профиля, а обмен
   * токена и `GET /students/me` идут в фоне. Сеть и 5xx сессию не завершают:
   * обмен просто повторится при следующем запросе. `400`/`401` — сервер сам
   * отказал: сессия и кэш профиля стираются, локальные данные остаются.
   */
  const restore = useCallback(async () => {
    const [refreshToken, cached] = await Promise.all([
      getStoredRefreshToken(),
      readCachedStudent(),
    ]);

    if (!mountedRef.current) {
      return;
    }

    if (refreshToken === null) {
      await forgetStudent();
      return;
    }

    if (cached !== null) {
      setStudent(cached);
    }

    setStatus('authenticated');

    const outcome = await refreshSession();

    if (!mountedRef.current) {
      return;
    }

    if (outcome === 'no-token' || outcome === 'rejected') {
      await forgetStudent();
      return;
    }

    if (outcome === 'unavailable') {
      return;
    }

    try {
      await acceptStudent(await fetchMe());
    } catch (error) {
      if (!mountedRef.current) {
        return;
      }

      // Токен только что обменяли, значит сессия жива: сетевую ошибку и 5xx
      // оставляем незамеченными — профиль возьмётся из кэша.
      if (error instanceof ApiError && (error.status === 0 || error.status >= 500)) {
        return;
      }

      await forgetStudent();
    }
  }, [acceptStudent, forgetStudent]);

  useEffect(() => {
    mountedRef.current = true;

    setSessionExpiredHandler(() => {
      void storeCachedStudent(null);

      if (mountedRef.current) {
        setStudent(null);
        setStatus('anonymous');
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

  const signIn = useCallback(
    async (input: LoginRequest) => {
      const response = await loginRequest(input);

      await acceptStudent(response.student);

      if (mountedRef.current) {
        setStatus('authenticated');
      }
    },
    [acceptStudent],
  );

  const signUp = useCallback(
    async (input: RegisterRequest) => {
      const response = await registerRequest(input);

      await acceptStudent(response.student);

      if (mountedRef.current) {
        setStatus('authenticated');
      }
    },
    [acceptStudent],
  );

  const signOut = useCallback(async () => {
    await logoutRequest();
    await forgetStudent();
  }, [forgetStudent]);

  const updateStudent = useCallback(
    async (input: UpdateStudentRequest) => {
      await acceptStudent(await updateProfile(input));
    },
    [acceptStudent],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ status, student, signIn, signUp, signOut, updateStudent }),
    [status, student, signIn, signUp, signOut, updateStudent],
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
