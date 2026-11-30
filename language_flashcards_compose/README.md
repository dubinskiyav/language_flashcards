# language_flashcards_compose

Docker Compose для проекта **Language Flashcards** (языковые карточки):
PostgreSQL, API (NestJS) и утилита миграций dbmate. Web-приложение появится позже.

## Структура

```
language_flashcards_compose/
├─ docker-compose.yml          # сервисы (db, migrate, api)
├─ .env.example                # шаблон переменных окружения
├─ db/
│  └─ postgresql.conf.example  # шаблон конфигурации PostgreSQL
└─ README.md
```

Исходники API — в `../apps/api` (сборка описана в `apps/api/Dockerfile`,
контекст сборки — корень репозитория).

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
     (на сервере — вне репозитория, например `/srv/docker/postgres/data`).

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
- `DB_POOL_MAX` — размер пула соединений `pg`.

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
```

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

## Обновление

```bash
git pull
cp db/postgresql.conf.example db/postgresql.conf   # если шаблон изменился
docker compose up -d
```

## Что дальше

Когда появится web:

- добавить `apps/web/Dockerfile`;
- раскомментировать сервис `web` в `docker-compose.yml`;
- в `.env` задать origin web-приложения в `CORS_ORIGINS`.

Схема данных и договорённости — в `../Архитектура.md`.
