import {
  apiRequest,
  getStoredRefreshToken,
  setAccessToken,
  storeRefreshToken,
} from './http';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  Student,
  UpdateStudentRequest,
} from './types';

/** Сохраняет пару токенов: access — в память, refresh — в SecureStore. */
export async function applyAuth(response: AuthResponse): Promise<void> {
  setAccessToken(response.tokens.accessToken);
  await storeRefreshToken(response.tokens.refreshToken);
}

/** Полная локальная очистка сессии (без обращения к серверу). */
export async function clearAuth(): Promise<void> {
  setAccessToken(null);
  await storeRefreshToken(null);
}

export async function login(input: LoginRequest): Promise<AuthResponse> {
  const response = await apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: input,
    auth: false,
  });

  await applyAuth(response);

  return response;
}

/** Регистрация: сервер сразу выдаёт пару токенов, как при входе. */
export async function register(input: RegisterRequest): Promise<AuthResponse> {
  const response = await apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: input,
    auth: false,
  });

  await applyAuth(response);

  return response;
}

export function fetchMe(): Promise<Student> {
  return apiRequest<Student>('/students/me');
}

/** Частичное обновление профиля: `nickname: null` очищает ник (см. PATCH /students/me). */
export function updateProfile(input: UpdateStudentRequest): Promise<Student> {
  return apiRequest<Student>('/students/me', {
    method: 'PATCH',
    body: input,
  });
}

/**
 * Выход: локальная сессия очищается сразу, а отзыв refresh-токена на сервере
 * уходит в фон. Без сети «Выйти» не ждёт таймаута запроса: токен просто
 * останется жить на сервере до истечения срока.
 */
export async function logout(): Promise<void> {
  const refreshToken = await getStoredRefreshToken();
  await clearAuth();

  if (refreshToken === null) {
    return;
  }

  void revokeRefreshToken(refreshToken);
}

/** Отзывает refresh-токен на сервере: ошибка сети или сервера выход не ломает. */
async function revokeRefreshToken(refreshToken: string): Promise<void> {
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
