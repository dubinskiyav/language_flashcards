import { apiRequest, getStoredRefreshToken, setAccessToken, storeRefreshToken } from './http';
import type {
  AuthResponse,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
} from './types';

/** Сохраняет пару токенов: access — в память, refresh — в localStorage. */
export function applyAuth(response: AuthResponse): void {
  setAccessToken(response.tokens.accessToken);
  storeRefreshToken(response.tokens.refreshToken);
}

/** Полная локальная очистка сессии (без обращения к серверу). */
export function clearAuth(): void {
  setAccessToken(null);
  storeRefreshToken(null);
}

export async function login(input: LoginRequest): Promise<AuthResponse> {
  const response = await apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: input,
    auth: false,
  });

  applyAuth(response);

  return response;
}

export async function register(input: RegisterRequest): Promise<AuthResponse> {
  const response = await apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: input,
    auth: false,
  });

  applyAuth(response);

  return response;
}

/**
 * Подтверждение email по токену из письма. Ссылка одноразовая: повторный
 * переход вернёт 400 «недействительна или истекла».
 */
export async function verifyEmail(token: string): Promise<void> {
  await apiRequest<void>('/auth/verify-email', {
    method: 'POST',
    body: { token },
    auth: false,
  });
}

/**
 * Повторная отправка письма по адресу. Сервер не раскрывает, зарегистрирован
 * ли адрес; 429 — письмо отправлено недавно (cooldown).
 */
export async function resendEmailVerification(email: string): Promise<void> {
  await apiRequest<void>('/auth/verify-email/resend', {
    method: 'POST',
    body: { email },
    auth: false,
  });
}

/**
 * Смена пароля. Сервер отзывает все прежние refresh-токены и возвращает новую
 * пару: текущая вкладка остаётся в системе, остальные сессии завершаются.
 */
export async function changePassword(input: ChangePasswordRequest): Promise<AuthResponse> {
  const response = await apiRequest<AuthResponse>('/auth/password', {
    method: 'PATCH',
    body: input,
  });

  applyAuth(response);

  return response;
}

/**
 * Выход: локальная сессия очищается всегда, затем делается попытка отозвать
 * refresh-токен на сервере. Недоступность сервера выход не блокирует.
 */
export async function logout(): Promise<void> {
  const refreshToken = getStoredRefreshToken();
  clearAuth();

  if (refreshToken === null) {
    return;
  }

  try {
    await apiRequest<void>('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
      auth: false,
    });
  } catch {
    // Локально уже вышли; серверный отзыв — best effort.
  }
}
