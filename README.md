# Language Flashcards

Приложение для изучения языков по карточкам: веб-интерфейс для создания и
редактирования контента, мобильное приложение для занятий (в том числе офлайн).

## Стек

| Часть | Технологии |
|---|---|
| API | NestJS + PostgreSQL (`pg`, явный SQL, без ORM) |
| Web | React + Vite |
| Mobile | Expo React Native + expo-sqlite |
| Деплой | Docker Compose |

## Структура

```
.
├─ Архитектура.md              # договорённости по модели данных и синхронизации
├─ language_flashcards_compose # Docker Compose: PostgreSQL, API, web, миграции
├─ apps/
│  ├─ api/                     # NestJS + pg (явный SQL), миграции в apps/api/db
│  └─ web/                     # React + Vite (SPA), сборка в статику за nginx
└─ packages/                   # появится: общие типы и схемы
```

## Документация

- [Архитектура.md](Архитектура.md) — именование таблиц и полей, правила
  изучения карточек, синхронизация офлайн-прогресса.
- [language_flashcards_compose/README.md](language_flashcards_compose/README.md) —
  запуск PostgreSQL в Docker.

## Быстрый старт (БД)

```bash
cd language_flashcards_compose
cp .env.example .env
cp db/postgresql.conf.example db/postgresql.conf
# отредактировать .env (DB_PASSWORD, PG_DATA_DIR)
docker compose up -d
```

## API

`apps/api` — NestJS (ESM) + `pg`, явный SQL без ORM. Схема БД — в той же папке
(`apps/api/db/migrations`), подключение идёт с `search_path=main,public`.

```bash
cd apps/api
npm install
npm run start:dev      # .env в apps/api
npm run typecheck
npm run build
```

Эндпоинты: `/api/v1/health`, `/api/v1/auth/*` (register, login, refresh, logout,
`PATCH /auth/password` — смена пароля), `/api/v1/students/me`, `/api/v1/modules`
(CRUD модулей), `/api/v1/modules/:moduleId/cards` и `/api/v1/cards/:cardId` (CRUD
карточек), `/api/v1/sync` и `/api/v1/sync/modules/:moduleId/cards` (полные снимки
для офлайн-клиента); документация Swagger — `/api/docs`. Запуск в Docker — сервис
`api` в `language_flashcards_compose` (см. его README).

Авторизация: пароль — Argon2id, access-токен — JWT HS256 на 15 минут, refresh —
opaque-токен в `refresh_token` (в базе только SHA-256) с ротацией при обновлении.
Секрет и TTL задаются через `JWT_SECRET`, `JWT_ACCESS_TTL_SECONDS`,
`REFRESH_TOKEN_TTL_DAYS` (см. `apps/api/.env.example`: там уже лежит готовое
случайное значение секрета, поэтому `cp .env.example .env` даёт рабочий
конфиг; на сервере значение лучше заменить своим — `openssl rand -base64 48`).
Смена `JWT_SECRET` разлогинивает всех: старые access-токены перестают
проходить проверку подписи.

Смена пароля (`PATCH /api/v1/auth/password`) не требует текущего пароля, но
новый не должен совпадать с текущим (`400`). Все refresh-токены студента при
этом отзываются, и клиент получает новую пару токенов.

## Web

`apps/web` — React 19 + Vite + TypeScript (SPA), роутинг — React Router 7,
запросы к API — TanStack Query. Сборка — статика, раздаётся nginx, запросы
`/api` проксируются на сервис `api` (один origin, CORS не нужен).

```bash
cd apps/web
npm install
npm run dev            # http://localhost:5173, /api проксируется на :3000
npm run typecheck
npm run build          # tsc --noEmit && vite build → dist/
```

Запуск в Docker — сервис `web` в `language_flashcards_compose`
(см. его README).

Авторизация на клиенте: access-токен живёт только в памяти вкладки, refresh — в
`localStorage`. При старте приложения сессия восстанавливается через
`POST /api/v1/auth/refresh`; на ответ `401` клиент один раз обновляет пару
токенов и повторяет запрос (параллельные запросы ждут общий refresh, чтобы не
ротировать токен наперегонки). Страницы: `/` — модули (только для
авторизованных), `/modules/:moduleId` — карточки модуля, `/modules/:moduleId/edit`
— редактирование модуля, `/login`, `/register`, `/profile` (ник и пароль), `*` — 404.

Данные модулей и карточек на клиенте — TanStack Query: ключи в
`src/api/queryKeys.ts`, после мутаций инвалидируются список, детали модуля и его
карточки, чтобы счётчик карточек и порядок всегда были свежими.

Все поля пароля (вход, регистрация, профиль) — общий компонент
`src/components/PasswordField.tsx` с кнопкой «показать/скрыть»; на входе длина
не ограничивается, на регистрации и смене пароля — минимум 8 символов.

Термины карточки могут быть многострочными: в формах добавления и правки это
`textarea` (до 200 символов, переносы строк относятся к тексту), а в списке
переносы отображаются как есть (`white-space: pre-line`).

## Миграции

Схема БД — вручную написанный SQL в `apps/api/db/migrations` (`0000_create_schema.sql`,
`0001_initial_schema.sql`), применяется через [dbmate](https://github.com/amacneil/dbmate)
из официального образа — сервис `migrate` в compose:

```bash
cd language_flashcards_compose
docker compose run --rm migrate up      # применить
docker compose run --rm migrate status  # что применено
```

Каждый файл содержит блоки `-- migrate:up` / `-- migrate:down`; применённые
миграции не редактируются — изменения оформляются новым файлом с timestamp-именем.
Подробности — в [language_flashcards_compose/README.md](language_flashcards_compose/README.md).

## HTTPS и домен

Сайт открывается по адресу **https://flashcards.adubinskiy.ru**. TLS терминирует
контейнер `caddy` (образ `caddy:2-alpine`): он получает и продлевает сертификат
Let's Encrypt, редиректит `http://` на `https://` и проксирует запросы в `web:80`.
Конфигурация — `language_flashcards_compose/Caddyfile`, домен и почта — в
`language_flashcards_compose/.env`:

```dotenv
APP_DOMAIN=flashcards.adubinskiy.ru
ACME_EMAIL=admin@adubinskiy.ru
```

Условия для выпуска сертификата:

- A-запись `flashcards.adubinskiy.ru` указывает на IP сервера
  (`dig +short flashcards.adubinskiy.ru @8.8.8.8`);
- на сервере открыты 80/tcp и 443/tcp (80 нужен Let's Encrypt для проверки);
- 80/443 не заняты другим веб-сервером: `ss -ltnp | grep -E ':(80|443) '`.

Проверка:

```bash
curl -sI http://flashcards.adubinskiy.ru | head -n 1    # 308 → https
curl -sI https://flashcards.adubinskiy.ru | head -n 1   # 200
docker compose logs -f caddy                            # certificate obtained successfully
```

Сертификаты хранятся в docker-томе `caddy_data`, продление автоматическое;
подробности и действия при ошибках — в
[language_flashcards_compose/README.md](language_flashcards_compose/README.md),
раздел «HTTPS и домен».

## Обновление на сервере

Пересобрать только API:

```bash
cd language_flashcards_compose
git pull
docker compose up -d --build --force-recreate api
```

Пересобрать только web:

```bash
cd language_flashcards_compose
git pull
docker compose up -d --build --force-recreate web
```

Обновить код и пересобрать всё (api + web):

```bash
cd language_flashcards_compose
git pull
docker compose run --rm migrate up
docker compose up -d --build
```

Полная пересборка без кэша:

```bash
cd language_flashcards_compose
docker compose build --no-cache
docker compose up -d --force-recreate
```

