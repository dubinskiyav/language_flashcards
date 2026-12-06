import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import {
  changePassword as changePasswordRequest,
  clearAuth,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
} from '../api/auth';
import { REFRESH_TOKEN_STORAGE_KEY, setSessionExpiredHandler } from '../api/http';
import { fetchMe as fetchMeRequest, updateProfile as updateProfileRequest } from '../api/students';
import type {
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  Student,
  UpdateStudentRequest,
} from '../api/types';
import { logAuth } from '../utils/authLog';
import { restoreSession } from './session';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: AuthStatus;
  student: Student | null;
  login: (input: LoginRequest) => Promise<void>;
  register: (input: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  saveProfile: (input: UpdateStudentRequest) => Promise<void>;
  /** Перечитать профиль с сервера (например, после подтверждения email). */
  reloadStudent: () => Promise<void>;
  changePassword: (input: ChangePasswordRequest) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [student, setStudent] = useState<Student | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    let active = true;

    // Сессия протухла посреди работы (refresh не удался) — уводим в анонимность.
    // Причину уже записал `perform` событием `session:expired`.
    setSessionExpiredHandler(() => {
      clearAuth();
      setStudent(null);
      setStatus('anonymous');
    });

    // Диагностика гонки вкладок: если refresh-токен сменила другая вкладка,
    // эта продолжит работать со своим access-токеном, а затем возьмёт новый
    // refresh из localStorage. Повторный refresh того же токена сервер теперь
    // прощает в пределах окна допуска (REFRESH_TOKEN_REUSE_GRACE_SECONDS).
    function handleStorage(event: StorageEvent): void {
      if (event.key === REFRESH_TOKEN_STORAGE_KEY) {
        logAuth('storage:refresh-token-changed', { cleared: event.newValue === null });
      }
    }

    window.addEventListener('storage', handleStorage);

    void restoreSession()
      .then((restored) => {
        if (!active) {
          return;
        }

        setStudent(restored);
        setStatus(restored === null ? 'anonymous' : 'authenticated');
      })
      .catch(() => {
        if (active) {
          setStatus('anonymous');
        }
      });

    return () => {
      active = false;
      setSessionExpiredHandler(null);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const login = useCallback(async (input: LoginRequest) => {
    const response = await loginRequest(input);
    logAuth('login:ok');
    setStudent(response.student);
    setStatus('authenticated');
  }, []);

  const register = useCallback(async (input: RegisterRequest) => {
    const response = await registerRequest(input);
    logAuth('register:ok');
    setStudent(response.student);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    logAuth('logout:user');
    await logoutRequest();
    setStudent(null);
    setStatus('anonymous');
  }, []);

  const saveProfile = useCallback(async (input: UpdateStudentRequest) => {
    const updated = await updateProfileRequest(input);
    setStudent(updated);
  }, []);

  const reloadStudent = useCallback(async () => {
    const profile = await fetchMeRequest();
    setStudent(profile);
  }, []);

  const changePassword = useCallback(async (input: ChangePasswordRequest) => {
    const response = await changePasswordRequest(input);
    setStudent(response.student);
    setStatus('authenticated');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      student,
      login,
      register,
      logout,
      saveProfile,
      reloadStudent,
      changePassword,
    }),
    [status, student, login, register, logout, saveProfile, reloadStudent, changePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (context === null) {
    throw new Error('useAuth используется вне AuthProvider');
  }

  return context;
}
