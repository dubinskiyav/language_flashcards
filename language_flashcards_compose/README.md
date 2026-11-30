# language_flashcards_compose

Docker Compose для проекта **Language Flashcards** (языковые карточки):
PostgreSQL, API (NestJS), web (React + Vite за nginx) и утилита миграций dbmate.

## Структура

```
language_flashcards_compose/
├─ docker-compose.yml          # сервисы (db, migrate, api, web)
├─ .env.example                # шаблон переменных окружения
├─ db/
│  └─ postgresql.conf.example  # шаблон конфигурации PostgreSQL
└─ README.md
```

Исходники API — в `../apps/api` (сборка описана в `apps/api/Dockerfile`,
контекст сборки — корень репозитория), исходники web — в `../apps/web`
(`apps/web/Dockerfile`, там же `nginx.conf`).

Локальные файлы (в git не попадают): `.env`, `db/postgresql.conf`,
`docker-compose.override.yml`.

## Первый запуск

1. Скопировать шаблоны:

```bash
cp .env.example .env
cp db/postgresql.conf.example db/postgresql.conf
```

2. Отредактировать `.env`:
   - `DB_PASSWORD` — задать свой пароль;
   - `PG_DATA_DIR` — каталог на хосте для данных PostgreSQL
     (на сервере — вне репозитория, например `/srv/docker/postgres/data`);
   - `JWT_SECRET` — в шаблоне уже лежит готовое случайное значение, так что
     API запустится и без правок. На сервере его лучше заменить своим:
     `sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -base64 48)|" .env`
     (подробности — в разделе «API»).

3. Поднять БД:

```bash
docker compose up -d
```

## Проверка

```bash
docker compose ps
docker compose exec db pg_isready -U "$DB_USER" -d "$DB_NAME"
```

Подключение к БД из контейнера:

```bash
docker compose exec db psql -U "$DB_USER" -d "$DB_NAME"
```

## Миграции (dbmate)

Схема БД ведётся вручную написанными SQL-миграциями в
`../apps/api/db/migrations`. Применяет их [dbmate](https://github.com/amacneil/dbmate)
из официального образа `ghcr.io/amacneil/dbmate` — отдельный сервис `migrate`
под профилем `tools`, поэтому `docker compose up -d` его не запускает.

```bash
docker compose run --rm migrate up        # применить все новые
docker compose run --rm migrate status    # список: [X] применена / [ ] нет
docker compose run --rm migrate rollback  # откатить последнюю (-- migrate:down)
docker compose run --rm migrate down      # откатить все
```

Флаг `--profile tools` для `run` не нужен: явно указанный сервис Compose
запускает независимо от профиля. Он нужен только командам, работающим со всем
проектом (`up`, `ps`, `stop`, `down`), если хотите включить утилиты в их состав.

Полезные детали:

- `DATABASE_URL` для контейнера собирается в `docker-compose.yml` из `DB_USER`,
  `DB_PASSWORD`, `DB_NAME`; снаружи dbmate не нужен.
- Каталог миграций смонтирован только на чтение (`:ro`): новые файлы создаются
  в репозитории вручную, имя — `YYYYMMDDHHMMSS_короткое_имя.sql`, внутри блоки
  `-- migrate:up` и `-- migrate:down`. Первые две миграции названы `0000_`/`0001_`;
  dbmate сортирует файлы по имени, поэтому смешение стилей допустимо, если новые
  файлы идут после старых (timestamp всегда больше).
- Учёт применённого ведётся в таблице `public.schema_migrations` (создаётся dbmate
  автоматически). Схема задана явно через `DBMATE_MIGRATIONS_TABLE`, потому что
  миграции меняют `search_path` на `main`, и иначе dbmate искал бы таблицу учёта
  в `main`.
- Каждая миграция выполняется в транзакции: упавшая миграция не оставляет
  полу-схему.
- Автодамп `schema.sql` отключён (`DBMATE_NO_DUMP_SCHEMA=true`): иначе после
  каждого `up` dbmate пытается писать `/db/schema.sql` внутрь контейнера.

## API

Сервис `api` собирается из `../apps/api` (NestJS, ESM, `pg`), слушает 3000 внутри
сети `backend`, наружу — `${API_PORT_EXTERNAL}` (по умолчанию 3000).

```bash
docker compose build api        # пересобрать после изменений кода
docker compose up -d api        # запустить
docker compose logs -f api      # логи
```

Проверка живости (проверяет и соединение с БД):

```bash
curl http://localhost:3000/api/v1/health
# {"status":"ok","database":"up","uptimeSeconds":12}
```

Swagger: `http://localhost:3000/api/docs`.

Перед первым запуском API примените миграции (раздел ниже): без схемы `main`
эндпоинты будут падать, а health вернёт 503.

Переменные в `.env`:

- `API_PORT_EXTERNAL` — порт на хосте;
- `CORS_ORIGINS` — список origin'ов через запятую; пусто — разрешены любые;
- `DB_POOL_MAX` — размер пула соединений `pg`;
- `JWT_SECRET` — секрет подписи access-токенов (HS256), не короче 32 символов.
  В `.env.example` уже лежит готовое случайное значение, поэтому копирование
  шаблона даёт рабочий конфиг; на сервере значение лучше заменить своим:
  `sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -base64 48)|" .env`,
  затем `docker compose up -d --force-recreate api`. Если строку удалить или
  оставить пустой, `docker compose` откажется создавать контейнер
  (`${JWT_SECRET:?...}`);
- `JWT_ACCESS_TTL_SECONDS` — время жизни access-токена, по умолчанию 900 (15 мин);
- `REFRESH_TOKEN_TTL_DAYS` — время жизни refresh-токена, по умолчанию 30.

### Авторизация

```bash
API=http://localhost:3000/api/v1

# Регистрация: сразу возвращает student + пару токенов
curl -s -X POST $API/auth/register -H 'Content-Type: application/json' \
  -d '{"login":"student","password":"correct-horse-battery","nickname":"Иван"}'

# Вход
curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"login":"student","password":"correct-horse-battery"}'

# Профиль (подставьте accessToken из ответа)
curl -s $API/students/me -H "Authorization: Bearer $ACCESS"

# Обновление пары токенов; старый refresh-токен при этом отзывается
curl -s -X POST $API/auth/refresh -H 'Content-Type: application/json' \
  -d '{"refreshToken":"..."}'

# Выход (идемпотентно, 204)
curl -s -o /dev/null -w '%{http_code}\n' -X POST $API/auth/logout \
  -H 'Content-Type: application/json' -d '{"refreshToken":"..."}'
```

Особенности:

- access-токен — JWT (HS256, 15 минут), refresh-токен — случайная строка,
  в базе хранится только её SHA-256;
- при каждом `refresh` токен ротируется; повторное использование уже
  использованного refresh-токена отзывает **все** токены студента и даёт 401;
- пароли хэшируются Argon2id (19 MiB, t=2, p=1).

### Модули и карточки

```bash
# Создать модуль
curl -s -X POST $API/modules -H "Authorization: Bearer $ACCESS" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Фрукты","description":"Базовые слова","isPublic":false}'

# Список: свои + публичные других студентов
curl -s $API/modules -H "Authorization: Bearer $ACCESS"

# Добавить карточку (позиция считается на сервере)
curl -s -X POST $API/modules/<moduleId>/cards -H "Authorization: Bearer $ACCESS" \
  -H 'Content-Type: application/json' -d '{"termRu":"яблоко","termEn":"apple"}'

# Карточки модуля по порядку
curl -s $API/modules/<moduleId>/cards -H "Authorization: Bearer $ACCESS"

# Изменить и удалить карточку
curl -s -X PATCH $API/cards/<cardId> -H "Authorization: Bearer $ACCESS" \
  -H 'Content-Type: application/json' -d '{"termEn":"apple (fruit)"}'
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE $API/cards/<cardId> \
  -H "Authorization: Bearer $ACCESS"
```

Особенности:

- название модуля уникально в рамках автора: повтор даёт `409`;
- чужие приватные модули неотличимы от несуществующих — `404`;
- `card_position` выдаёт сервер (`COALESCE(MAX(card_position)+1, 0)`) под
  блокировкой строки модуля, поэтому параллельные вставки не конфликтуют;
- изменения карточек поднимают `module_updated_at` модуля — по нему клиент
  определяет, что контент изменился.

### Синхронизация (офлайн-клиент)

```bash
# Все модули: свои + публичные других студентов
curl -s $API/sync -H "Authorization: Bearer $ACCESS"

# Все карточки конкретного модуля по порядку
curl -s $API/sync/modules/<moduleId>/cards -H "Authorization: Bearer $ACCESS"
```

Ответы содержат `serverTime` и полный снимок (`modules` / `cards`).
Клиент хранит контент локально (SQLite / IndexedDB) и при синхронизации:

1. запрашивает `GET /sync`;
2. удаляет локальные модули, которых нет в ответе;
3. добавляет новые и обновляет изменившиеся;
4. для каждого модуля запрашивает `GET /sync/modules/:moduleId/cards`
   и так же выравнивает карточки.

Прогресс изучения хранится только на устройстве и в API не отправляется.

### Разработка API без Docker

Нужны Node.js 24+ и доступ к PostgreSQL (например, через проброшенный порт 5435,
см. раздел «Доступ к БД с хоста»):

```bash
cd ../apps/api
npm install
npm run start:dev        # watch-режим, .env читается из apps/api/.env
```

`apps/api/.env`:

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=postgres://SYSDBA:masterkey@localhost:5435/language_flashcards?sslmode=disable
CORS_ORIGINS=http://localhost:5173
# можно скопировать значение из apps/api/.env.example или сгенерировать своё:
# openssl rand -base64 48
JWT_SECRET=<значение из apps/api/.env.example>
```

Проверки: `npm run typecheck`, `npm run build`.

## Web

Сервис `web` собирается из `../apps/web` в два этапа: `node:24-alpine` собирает
статику (`vite build`), `nginx:alpine` её раздаёт. Наружу — `${WEB_PORT_EXTERNAL}`
(по умолчанию 80), внутри сети `backend` — имя `web`.

```bash
docker compose build web        # пересобрать после изменений кода
docker compose up -d web        # запустить
docker compose logs -f web      # логи nginx
```

Проверка живости и доступность сайта:

```bash
curl -s http://localhost:80/healthz          # ok
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:80/
```

Особенности:

- `nginx.conf` раздаёт SPA: неизвестный путь отдаёт `index.html`, поэтому
  перезагрузка на `/modules/<id>` не даёт 404;
- все запросы к `/api/` проксируются на `http://api:3000` внутри сети, то есть
  браузер работает с одним origin — CORS в production не нужен;
- статика из `/assets/` кэшируется на год (у файлов хэш в имени).

Переменные в `.env`:

- `WEB_PORT_EXTERNAL` — порт на хосте, по умолчанию 80.

### Разработка web без Docker

Нужны Node.js 24+ и запущенный API на `http://localhost:3000`:

```bash
cd ../apps/web
npm install
npm run dev             # Vite на http://localhost:5173
```

Dev-сервер сам проксирует `/api` на `http://localhost:3000`
(`vite.config.ts`), поэтому фронт всегда обращается к относительным путям.

Проверки: `npm run typecheck`, `npm run build`.

## Остановка

```bash
docker compose stop      # остановить
docker compose down      # удалить контейнеры (данные остаются в PG_DATA_DIR)
```

## Конфигурация PostgreSQL

`db/postgresql.conf.example` — шаблон, скопированный из стандартного конфига
PostgreSQL с добавленными параметрами (автовакуум, логирование медленных
запросов, `synchronous_commit=off`). Файл монтируется в контейнер:

```
./db/postgresql.conf:/etc/postgresql/postgresql.conf
```

После правки конфига: `docker compose restart db`.

## Доступ к БД с хоста (разработка)

Создать `docker-compose.override.yml` (в git не попадает):

```yaml
services:
  db:
    ports:
      - "5435:5432"
```

и в `.env` раскомментировать `DB_PORT_EXTERNAL=5435`.

## Резервная копия

```bash
docker compose exec -T db pg_dump -U "$DB_USER" -d "$DB_NAME" > backup_$(date +%F).sql
```

Восстановление:

```bash
cat backup_2026-11-30.sql | docker compose exec -T db psql -U "$DB_USER" -d "$DB_NAME"
```

## Обновление и пересборка

Сервер, каталог `language_flashcards_compose`:

```bash
cd language_flashcards_compose
git pull
docker compose run --rm migrate up
docker compose up -d --build
```

Пересобрать только API:

```bash
docker compose up -d --build --force-recreate api
```

Пересобрать только web:

```bash
docker compose up -d --build --force-recreate web
```

Если меняли `WEB_PORT_EXTERNAL` в `.env`, тоже нужен `--force-recreate`,
иначе контейнер останется со старым пробросом порта.

Полная пересборка без кэша:

```bash
docker compose build --no-cache
docker compose up -d --force-recreate
```

Логи API:

```bash
docker compose logs -f api
```

Остановить:

```bash
docker compose down
```

Смена `JWT_SECRET` разлогинивает всех: ранее выданные access-токены перестают
проверяться (refresh-токены в базе остаются, но приложение к ним вернётся только
после нового входа).

## Что дальше

- Мобильное приложение (Expo React Native + `expo-sqlite`): офлайн-синхронизация
  через уже готовые `GET /sync` и `GET /sync/modules/:moduleId/cards`.
- Общие типы DTO и генерация API-клиента из Swagger (`/api/docs-json`) — в
  `packages/`.

Схема данных и договорённости — в `../Архитектура.md`.
