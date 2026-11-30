# language_flashcards_compose

Docker Compose для проекта **Language Flashcards** (языковые карточки).

Пока в стеке только PostgreSQL — приложение (API и web) появится позже и будет
включено в `docker-compose.yml`.

## Структура

```
language_flashcards_compose/
├─ docker-compose.yml          # сервисы (db, migrate)
├─ .env.example                # шаблон переменных окружения
├─ db/
│  └─ postgresql.conf.example  # шаблон конфигурации PostgreSQL
└─ README.md
```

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

Когда появятся API и web:

- добавить `api/Dockerfile.api` и `web/Dockerfile.web`;
- раскомментировать сервисы `api` и `web` в `docker-compose.yml`;
- в `.env` задать `API_PORT_EXTERNAL` и `JWT_SECRET`.

Схема данных и договорённости — в `../Архитектура.md`.
