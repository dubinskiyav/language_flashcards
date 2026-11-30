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
├─ language_flashcards_compose # Docker Compose: PostgreSQL (позже API и web)
├─ apps/                       # появится: api, web, mobile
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

## Миграции

Схема БД — вручную написанный SQL в `apps/api/db/migrations` (`0000_create_schema.sql`,
`0001_initial_schema.sql`), применяется через [dbmate](https://github.com/amacneil/dbmate)
из официального образа — сервис `migrate` в compose:

```bash
cd language_flashcards_compose
docker compose --profile tools run --rm migrate up      # применить
docker compose --profile tools run --rm migrate status  # что применено
```

Каждый файл содержит блоки `-- migrate:up` / `-- migrate:down`; применённые
миграции не редактируются — изменения оформляются новым файлом с timestamp-именем.
Подробности — в [language_flashcards_compose/README.md](language_flashcards_compose/README.md).

