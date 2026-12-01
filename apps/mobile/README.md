# Mobile — Language Flashcards

Мобильное приложение (Expo SDK 58, expo-router, TypeScript): список модулей
карточек с локальным кэшем в SQLite и синхронизацией с API.

## Запуск

```bash
cd apps/mobile
cp .env.example .env   # EXPO_PUBLIC_API_BASE_URL
npm install
npx expo start         # Expo Go / эмулятор
npm run typecheck      # tsc --noEmit
```

`EXPO_PUBLIC_API_BASE_URL` — абсолютный адрес API без завершающего слэша:

- прод: `https://flashcards.adubinskiy.ru/api/v1` (Caddy → nginx → api);
- локально: `http://<IP-компьютера>:3000/api/v1`, API запускается
  `npm run start:dev` в `apps/api` и слушает `0.0.0.0:3000`.

Без `.env` используется прод-адрес.

## Структура

```
app/                     # маршруты expo-router
  _layout.tsx            # AuthProvider + Stack
  (tabs)/_layout.tsx     # нижние вкладки: «Модули» и «Профиль»
  (tabs)/index.tsx       # список модулей (FlatList, pull-to-refresh)
  (tabs)/profile.tsx     # профиль / вход-выход
  login.tsx              # вход по логину и паролю
src/
  api/                   # http-клиент, DTO, запросы к /modules и /auth
  auth/AuthContext.tsx   # статус сессии: loading | guest | authenticated
  db/                    # SQLite: подключение, миграции, репозиторий модулей
  sync/                  # снимок списка модулей с сервера → SQLite
  components/            # Avatar, ModuleListItem
  utils/                 # ошибки API, склонение «N карточек»
```

## Как работает синхронизация

1. Старт: читаем `module` из SQLite и сразу рендерим список.
2. Восстановление сессии: refresh-токен из `expo-secure-store` →
   `POST /auth/refresh` → `GET /students/me`.
3. `GET /modules` → в одной транзакции upsert по `module_id` и удаление строк,
   которых нет в ответе; затем список перечитывается из SQLite.
4. Ошибка сети — кэш остаётся, сверху баннер с «Повторить». `401` — сессия
   сбрасывается, показываются кэш и приглашение войти.

UI никогда не рендерит ответ сервера напрямую — только данные из SQLite.

## Локальная схема

Одна таблица, поля с префиксом таблицы, версия схемы — `PRAGMA user_version`
(миграции в `src/db/client.ts`):

| Поле | Тип | Смысл |
|---|---|---|
| `module_id` | TEXT PK | id модуля на сервере |
| `module_author_id` | TEXT | автор |
| `module_title` | TEXT | название |
| `module_description` | TEXT NULL | описание |
| `module_is_public` | INTEGER | 0/1 |
| `module_card_count` | INTEGER | число карточек |
| `module_is_owner` | INTEGER | 0/1, модуль текущего студента |
| `module_created_at` / `module_updated_at` | TEXT | ISO-время сервера |
| `module_synced_at` | TEXT | когда строка получена с сервера |

Индекс: `ix_module_updated_at` по `module_updated_at`.

## Ограничения текущего этапа

- Только модули: карточки, прогресс занятий и офлайн-ответы не реализованы.
- Регистрации нет — аккаунт создаётся в веб-версии.
- Тап по модулю пока ничего не открывает (заглушка).
