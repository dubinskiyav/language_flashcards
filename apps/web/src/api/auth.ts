import { apiRequest, getStoredRefreshToken, setAccessToken, storeRefreshToken } from './http';
import type { AuthResponse, LoginRequest, RegisterRequest } from './types';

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
