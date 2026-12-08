# language_flashcards_compose

Docker Compose для проекта **Language Flashcards** (языковые карточки):
PostgreSQL, API (NestJS), web (React + Vite за nginx), HTTPS-вход Caddy
и утилита миграций dbmate.

## Структура

```
language_flashcards_compose/
├─ docker-compose.yml          # сервисы (db, migrate, api, web, caddy, mailpit)
├─ Caddyfile                   # HTTPS: сертификат Let's Encrypt и проксирование на web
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
   - `WEB_APP_URL` — адрес сайта (например, `https://langflash.xyz`):
     из него собирается ссылка в письме подтверждения email, без него API
     не стартует;
   - `SMTP_HOST`/`SMTP_PORT` — по умолчанию письма принимает Mailpit этого
     compose (`mailpit:1025`, интерфейс — `http://127.0.0.1:8025`); для
     production укажите реальный SMTP и `SMTP_USER`/`SMTP_PASSWORD`;
   - `JWT_SECRET` — в шаблоне уже лежит готовое случайное значение, так что
     API запустится и без правок. На сервере его лучше заменить своим:
     `sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -base64 48)|" .env`
     (подробности — в разделе «API»);
   - `APP_DOMAIN` и `ACME_EMAIL` — домен для HTTPS и почта для Let's Encrypt
     (подробности — в разделе «HTTPS и домен»). В шаблоне уже подставлены
     `langflash.xyz` и `admin@adubinskiy.ru` — если домен другой, поменяйте оба
     значения;
   - `OLD_APP_DOMAIN` — прежний домен (в шаблоне `flashcards.adubinskiy.ru`).
     На нём `/api/*` проксируется как раньше, а сайт и `/downloads/` отдают 301
     на `APP_DOMAIN`. Нужен, пока установленные APK ходят на старый адрес;
     если старого домена нет, переменную можно не задавать.

3. Поднять БД и сайт:

```bash
docker compose up -d
```

Caddy при первом запуске попросит сертификат у Let's Encrypt. Это получится
только если A-запись `APP_DOMAIN` уже указывает на сервер, а порты 80 и 443
открыты (раздел «HTTPS и домен»).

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
сети `backend`, на хост — только `127.0.0.1:${API_PORT_EXTERNAL}` (по умолчанию
3000). Наружу порт не публикуется: браузер обращается к API через `web`
(`/api/` → `api:3000`), а снаружи доступен лишь 80/443 Caddy.

Сборка и перезапуск — команды в корневом [README.md](../README.md).

Проверка живости (проверяет и соединение с БД):

```bash
curl http://localhost:3000/api/v1/health
# {"status":"ok","database":"up","uptimeSeconds":12}
```

Swagger: `http://localhost:3000/api/docs`.

Перед первым запуском API примените миграции (раздел ниже): без схемы `main`
эндпоинты будут падать, а health вернёт 503.

Переменные в `.env`:

- `API_PORT_EXTERNAL` — порт на `127.0.0.1` для отладки (`curl` с сервера),
  по умолчанию 3000; наружу не открывается;
- `CORS_ORIGINS` — список origin'ов через запятую; пусто — разрешены любые;
- `DB_POOL_MAX` — размер пула соединений `pg`;
- `WEB_APP_URL` — базовый URL сайта (например, `https://langflash.xyz`).
  Из него собирается ссылка в письме подтверждения email, поэтому API без этой
  переменной не запустится (`${WEB_APP_URL:?...}`);
- `EMAIL_VERIFICATION_TTL_HOURS` — срок жизни ссылки подтверждения, по умолчанию 24;
- `EMAIL_RESEND_COOLDOWN_SECONDS` — минимальный интервал между письмами на один
  адрес, по умолчанию 60;
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` — SMTP для
  писем. По умолчанию — сервис `mailpit` этого compose (`SMTP_HOST=mailpit`,
  порт 1025). Для production укажите реальный SMTP (Resend, Yandex 360 и т.п.)
  и заполните логин/пароль; при пустом `SMTP_HOST` письма не отправляются, а
  ссылка пишется в лог API;
- `MAIL_FROM` — отправитель писем (`Language Flashcards <no-reply@...>`);
- `MAILPIT_HTTP_PORT` (по умолчанию 8025) и `MAILPIT_SMTP_PORT` (1025) — порты
  Mailpit на `127.0.0.1` хоста: веб-интерфейс писем и SMTP для локального API;
- `JWT_SECRET` — секрет подписи access-токенов (HS256), не короче 32 символов.
  В `.env.example` уже лежит готовое случайное значение, поэтому копирование
  шаблона даёт рабочий конфиг; на сервере значение лучше заменить своим:
  `sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -base64 48)|" .env`,
  затем пересоздать контейнер `api` (команда — в корневом
  [README.md](../README.md), раздел «Обновление на сервере»). Если строку удалить или
  оставить пустой, `docker compose` откажется создавать контейнер
  (`${JWT_SECRET:?...}`);
- `JWT_ACCESS_TTL_SECONDS` — время жизни access-токена, по умолчанию 900 (15 мин);
- `REFRESH_TOKEN_TTL_DAYS` — время жизни refresh-токена, по умолчанию 365 дней.
  Срок продлевается при каждом обновлении (скользящее окно): пока сайтом
  пользуются, вход не слетает; 365 дней простоя — выход. Меньшее значение
  (например, 30) ограничит и срок бездействия.

### Авторизация

```bash
API=http://localhost:3000/api/v1

# Регистрация: сразу возвращает student + пару токенов
curl -s -X POST $API/auth/register -H 'Content-Type: application/json' \
  -d '{"login":"student","email":"student@example.com","password":"correct-horse-battery","nickname":"Иван"}'

# Вход
curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"login":"student","password":"correct-horse-battery"}'

# Профиль (подставьте accessToken из ответа)
curl -s $API/students/me -H "Authorization: Bearer $ACCESS"

# Частичное обновление профиля: email и/или ник (nickname: null очищает ник)
curl -s -X PATCH $API/students/me -H "Authorization: Bearer $ACCESS" \
  -H 'Content-Type: application/json' -d '{"email":"new@example.com","nickname":"Иван"}'

# Обновление access-токена; refresh-токен остаётся прежним, продлевается его срок
curl -s -X POST $API/auth/refresh -H 'Content-Type: application/json' \
  -d '{"refreshToken":"..."}'

# Выход (идемпотентно, 204)
curl -s -o /dev/null -w '%{http_code}\n' -X POST $API/auth/logout \
  -H 'Content-Type: application/json' -d '{"refreshToken":"..."}'
```

Особенности:

- access-токен — JWT (HS256, 15 минут), refresh-токен — случайная строка,
  в базе хранится только её SHA-256;
- `refresh` не ротирует токен: обмен идемпотентен, поэтому повтор запроса,
  вторая вкладка или восстановленная вкладка телефона не могут разлогинить
  пользователя. Продлевается только срок действия (`REFRESH_TOKEN_TTL_DAYS`);
  отзыв бывает лишь явным — выход (`/auth/logout`) и смена пароля отзывают все
  refresh-токены студента;
- пароли хэшируются Argon2id (19 MiB, t=2, p=1).

### Подтверждение email

Регистрация (`POST /auth/register`) по-прежнему сразу возвращает пару токенов,
но email в профиле остаётся неподтверждённым (`emailVerifiedAt: null`) — сайт
показывает баннер и предлагает подтвердить адрес. Письмо уходит автоматически.

```bash
# Подтверждение по токену из письма (ссылка ведёт на сайт: /verify-email?token=...)
curl -s -o /dev/null -w '%{http_code}\n' -X POST $API/auth/verify-email \
  -H 'Content-Type: application/json' -d '{"token":"<token из письма>"}'   # 204

# Повторная отправка письма (адрес не раскрывается: 202 и для незарегистрированного)
curl -s -o /dev/null -w '%{http_code}\n' -X POST $API/auth/verify-email/resend \
  -H 'Content-Type: application/json' -d '{"email":"student@example.com"}' # 202

# Повторная отправка для текущего авторизованного студента (кнопка в профиле)
curl -s -o /dev/null -w '%{http_code}\n' -X POST $API/students/me/email-verification \
  -H "Authorization: Bearer $ACCESS"                                      # 202
```

Особенности:

- токен — 32 случайных байта в base64url; в таблице `email_verification_token`
  хранится только его SHA-256, ссылка одноразовая и живёт
  `EMAIL_VERIFICATION_TTL_HOURS` часов (по умолчанию 24);
- при повторной отправке прежние ссылки аннулируются, а между письмами на один
  адрес выдерживается `EMAIL_RESEND_COOLDOWN_SECONDS` (по умолчанию 60 секунд);
  нарушение даёт `429` с `retryAfterSeconds` в теле;
- при смене email через `PATCH /students/me` адрес помечается неподтверждённым
  (`emailVerifiedAt: null`) и письмо уходит на новый адрес; если адрес не
  изменился, метка подтверждения сохраняется;
- по умолчанию письма принимает сервис `mailpit` этого compose — веб-интерфейс
  `http://127.0.0.1:8025` (на сервере — через SSH-туннель:
  `ssh -L 8025:127.0.0.1:8025 <сервер>`). Так удобно на стенде: письма никуда
  не уходят, а ссылку видно в интерфейсе;
- для реальной доставки укажите в `.env` SMTP своего домена и пересоздайте API
  (`docker compose up -d --build api`). Домен проекта — на Beget, поэтому
  проще всего завести ящик в его панели (например, `no-reply@adubinskiy.ru`):

  ```ini
  SMTP_HOST=smtp.beget.com
  SMTP_PORT=465
  SMTP_SECURE=true
  SMTP_USER=no-reply@adubinskiy.ru
  SMTP_PASSWORD=пароль_этого_ящика
  MAIL_FROM="Language Flashcards <no-reply@adubinskiy.ru>"
  ```

  `MAIL_FROM` должен совпадать с `SMTP_USER` (или быть его алиасом), иначе
  Beget подменит отправителя или отклонит письмо. Порт 587/2525 — это
  STARTTLS, для них `SMTP_SECURE=false`;
- чтобы письма не попадали в спам, настройте DNS домена: SPF
  (`TXT`: `v=spf1 include:beget.com ~all`), DKIM (включается в панели Beget,
  запись `beget._domainkey`), по желанию DMARC
  (`_dmarc`: `v=DMARC1; p=none; rua=mailto:admin@adubinskiy.ru`). Проверить
  готовность письма можно через `https://www.mail-tester.com` (цель — 10/10)
  или по заголовку `Authentication-Results` в полученном письме;
- таймауты SMTP в API — 10 секунд на подключение, приветствие и сокет: при
  недоступном почтовом сервере регистрация не «зависает», а завершается, а
  ошибка попадает в лог (`docker compose logs -f api`). Письмо всегда можно
  запросить повторно из профиля;
- у Beget есть лимит на число писем с ящика в час; для рассылок на сотни
  адресов в день лучше взять транзакционный сервис (Brevo, Resend, SendGrid) —
  у них SMTP-доступ настраивается так же, но нужен отдельный поддомен
  отправки и проверка домена;
- лимиты запросов (in-memory на процесс API, ключ — IP клиента, для писем ещё и
  адрес): регистрация — 5 за 10 минут, вход — 10 в минуту, повторная отправка
  письма — 5 за 10 минут, подтверждение — 20 за 10 минут. За прокси реальный IP
  берётся из `X-Forwarded-For` (`trust proxy`), поэтому все клиенты не сливаются
  в один счётчик. При горизонтальном масштабировании счётчики нужно вынести в
  Redis.

### Модули и карточки

```bash
# Создать модуль (языковая пара необязательна — по умолчанию из профиля)
curl -s -X POST $API/modules -H "Authorization: Bearer $ACCESS" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Фрукты","description":"Базовые слова","sourceLanguageCode":"ru","targetLanguageCode":"tr"}'

# Список: только модули текущего студента
curl -s $API/modules -H "Authorization: Bearer $ACCESS"

# Добавить карточку (позиция считается на сервере)
curl -s -X POST $API/modules/<moduleId>/cards -H "Authorization: Bearer $ACCESS" \
  -H 'Content-Type: application/json' -d '{"termSource":"яблоко","termTarget":"elma"}'

# Карточки модуля по порядку
curl -s $API/modules/<moduleId>/cards -H "Authorization: Bearer $ACCESS"

# Изменить и удалить карточку
curl -s -X PATCH $API/cards/<cardId> -H "Authorization: Bearer $ACCESS" \
  -H 'Content-Type: application/json' -d '{"termTarget":"elma (meyve)"}'
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE $API/cards/<cardId> \
  -H "Authorization: Bearer $ACCESS"
```

Особенности:

- название модуля уникально в рамках автора: повтор даёт `409`;
- модули видны только своему автору: чужой модуль (и его карточки) неотличим от
  несуществующего — `404`. Флаг `isPublic` в схеме оставлен на будущее (общий
  каталог), сейчас он ни на что не влияет и в запросах не принимается;
- `card_position` выдаёт сервер (`COALESCE(MAX(card_position)+1, 0)`) под
  блокировкой строки модуля, поэтому параллельные вставки не конфликтуют;
- изменения карточек поднимают `module_updated_at` модуля — по нему клиент
  определяет, что контент изменился.

### Синхронизация (офлайн-клиент)

```bash
# Все модули текущего студента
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

Мобильное приложение хранит прогресс изучения только на устройстве и в API его не
отправляет. Веб-версия ведёт отдельный прогресс на сервере в таблице `card_progress`.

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
# ссылка в письме ведёт на dev-сервер Vite
WEB_APP_URL=http://localhost:5173
# письма — в Mailpit из compose (порт проброшен на 127.0.0.1:1025).
# Если Mailpit не запущен, оставьте SMTP_HOST пустым: ссылка будет в логе API.
SMTP_HOST=localhost
SMTP_PORT=1025
MAIL_FROM=Language Flashcards <no-reply@localhost>
```

Письма подтверждения email удобно смотреть в Mailpit (`docker compose up -d mailpit`,
интерфейс — `http://127.0.0.1:8025`); при пустом `SMTP_HOST` ссылка пишется в лог
API (`SMTP не настроен: ... Ссылка: ...`).

Проверки (`typecheck`, `build`) — в корневом [README.md](../README.md).

## Web

Сервис `web` собирается из `../apps/web` в два этапа: `node:24-alpine` собирает
статику (`vite build`), `nginx:alpine` её раздаёт. Внутри сети `backend` — имя
`web`. На хост порт публикуется только на `127.0.0.1`
(`127.0.0.1:${WEB_PORT_EXTERNAL}:80`, по умолчанию 8080) — это порт для отладки.
Сайт наружу отдаёт `caddy` на 80/443 (раздел «HTTPS и домен»).

Сборка и перезапуск — команды в корневом [README.md](../README.md).

Проверка живости и доступность сайта:

```bash
curl -s http://localhost:8080/healthz          # ok
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8080/
curl -sI https://langflash.xyz/ | head -n 1    # 200 — сайт по HTTPS
```

Особенности:

- `nginx.conf` раздаёт SPA: неизвестный путь отдаёт `index.html`, поэтому
  перезагрузка на `/modules/<id>` не даёт 404;
- все запросы к `/api/` проксируются на `http://api:3000` внутри сети, то есть
  браузер работает с одним origin — CORS в production не нужен;
- статика из `/assets/` кэшируется на год (у файлов хэш в имени).

Переменные в `.env`:

- `WEB_PORT_EXTERNAL` — порт на `127.0.0.1` для отладки, по умолчанию 8080.
  Наружу он не открывается: снаружи сайт доступен только через Caddy.

### APK для Android

Кнопка «Скачать для Android» на главной ведёт на `/downloads/language-flashcards.apk`.
Каталог `downloads` (или `APK_DIR` из `.env`) монтируется в `web` как
`/usr/share/nginx/html/downloads:ro`, поэтому **пересборка и перезапуск
контейнеров для обновления APK не нужны** — nginx читает файл с диска на каждый
запрос:

```bash
cd apps/mobile/android
./gradlew.bat assembleRelease        # Windows; на Linux/macOS — ./gradlew
scp -i ~/keys/rsa/key -o IdentitiesOnly=yes \
  app/build/outputs/apk/release/language-flashcards.apk \
  root@langflash.xyz:/opt/language_flashcards/language_flashcards_compose/downloads/

# проверка: файл на месте и раздаётся с нужным типом
curl -sI https://langflash.xyz/downloads/language-flashcards.apk | head -n 3
# HTTP/2 200, content-type: application/vnd.android.package-archive
```

Особенности:

- `APK_DIR` в `.env` должен указывать на тот же каталог, куда идёт `scp`
  (по умолчанию `./downloads`); сверить, что видит контейнер:
  `docker compose exec web ls -l /usr/share/nginx/html/downloads`;
- `location /downloads/` отдаёт `expires 1h`, а имя файла не меняется — браузер
  может отдать копию из кэша; для проверки конкретной сборки открывайте
  `/downloads/language-flashcards.apk?v=2` и следите за `Last-Modified`;
- при выпуске новой сборки поднимайте `versionCode` и `versionName` в
  `apps/mobile/android/app/build.gradle` — иначе Android считает APK той же
  версией (обновление поверх возможно, но «Обновить» не показывается);
- release подписывается `signingConfigs.debug` (`apps/mobile/android/app/debug.keystore`):
  обновления поверх установленного приложения проходят только с тем же ключом,
  поэтому ключ нельзя терять/менять;
- перезапуск контейнеров нужен только при изменении кода API/web
  (`docker compose up -d --build api`), сам APK к ним отношения не имеет.

### Разработка web без Docker

Нужны Node.js 24+ и запущенный API на `http://localhost:3000`:

```bash
cd ../apps/web
npm install
npm run dev             # Vite на http://localhost:5173
```

Dev-сервер сам проксирует `/api` на `http://localhost:3000`
(`vite.config.ts`), поэтому фронт всегда обращается к относительным путям.

Проверки (`typecheck`, `build`) — в корневом [README.md](../README.md).

## HTTPS и домен

TLS терминирует сервис `caddy` (образ `caddy:2-alpine`). Он получает сертификаты
Let's Encrypt для `APP_DOMAIN` и `www.APP_DOMAIN`, сам их продлевает, редиректит
`http://` на `https://` и проксирует запросы в `web:80`. Конфигурация — в
`Caddyfile`, домены и почта — в `.env`.

Редирект `http://` → `https://` для `APP_DOMAIN` и `www.APP_DOMAIN` объявлен в
`Caddyfile` явно — блок `http://{$APP_DOMAIN}, http://www.{$APP_DOMAIN}` — и
отдаёт `308` с `Cache-Control: no-store`. Автоматический редирект Caddy идёт без
`Cache-Control`, а такой ответ Safari (в том числе на iOS) кэширует почти
бессрочно: после неудачного деплоя устройство могло запомнить редирект на
нерабочий https, и ввод домена без схемы («langflash.xyz») перестал открываться,
хотя `https://langflash.xyz/` работал. Путь `/.well-known/acme-challenge/*` блок
не перехватывает: на время ACME-проверки Caddy подставляет свой обработчик
раньше остальных маршрутов, а основной способ проверки — TLS-ALPN-01 на 443.

`www.APP_DOMAIN` отдаёт 301 на `APP_DOMAIN`. Если задан `OLD_APP_DOMAIN`
(прежний домен), он тоже обслуживается: `/api/*` на нём проксируется в `web:80`
без редиректа — этого требуют уже установленные APK, потому что 301/302 на POST
превратился бы в GET без тела запроса, — а всё остальное (сайт, `/downloads/`)
отдаёт 301 на новый домен.

Что нужно один раз:

1. A-записи `APP_DOMAIN`, `www.APP_DOMAIN` и (если используется) `OLD_APP_DOMAIN`
   → IP сервера. В панели Beget: домен → «Редактировать DNS» → «Быстрое
   добавление»: Name `@` и `www`, Type `A`, Address IPv4 — IP сервера.
   Проверка:

   ```bash
   dig +short langflash.xyz @8.8.8.8          # Windows: Resolve-DnsName
   dig +short www.langflash.xyz @8.8.8.8
   dig +short flashcards.adubinskiy.ru @8.8.8.8
   ```

2. Открыть на сервере 80/tcp и 443/tcp (и 443/udp для HTTP/3). Порт 80 нужен
   Let's Encrypt для проверки домена.
3. В `.env` задать `APP_DOMAIN`, `OLD_APP_DOMAIN` и `ACME_EMAIL`.
4. `docker compose up -d` — появится контейнер `caddy`.

Проверка:

```bash
curl -sI https://langflash.xyz | head -n 1                     # 200
curl -sI http://langflash.xyz | head -n 1                      # 308 → https (Cache-Control: no-store)
curl -sI https://www.langflash.xyz | head -n 1                 # 301 → https://langflash.xyz/
curl -sI https://flashcards.adubinskiy.ru | head -n 1          # 301 → https://langflash.xyz/
curl -s  https://flashcards.adubinskiy.ru/api/v1/health        # 200 — API для старых APK
docker compose logs -f caddy                                   # certificate obtained successfully
```

Если сертификат не выпускается:

- `docker compose logs caddy` — там причина (таймаут ACME-проверки, неверная
  A-запись, занятый 80/443);
- убедитесь, что публичный DNS отдаёт IP сервера, а порт 80 свободен
  (`ss -ltnp | grep ':80 '`);
- Caddy повторяет попытки сам, но у Let's Encrypt есть лимит неудачных выпусков
  (5 в час на домен) — не перезапускайте контейнер десятки раз подряд.

Сертификаты лежат в томе `caddy_data`: пересоздание контейнера и перезагрузка
сервера их не теряют, продление идёт автоматически. Посмотреть:

```bash
docker compose exec caddy ls /data/caddy/certificates
```

Принудительно перевыпустить (например, сменили домен):

```bash
docker compose down
docker volume rm ${PROJECT_NAME:-language_flashcards}_caddy_data
docker compose up -d
```

`Caddyfile` смонтирован только на чтение; после его правки: `docker compose restart caddy`.

## Остановка

```bash
docker compose stop      # остановить
docker compose down      # удалить контейнеры (данные остаются в PG_DATA_DIR)
```

Только база (PostgreSQL — контейнер `db`, отдельного сервиса в системе нет):

```bash
docker compose stop db            # остановить БД; данные остаются в PG_DATA_DIR
docker compose ps                 # проверить, что db остановлен
docker compose start db           # поднять обратно (или: docker compose up -d db)
docker compose stop -t 60 db      # если ждём долгого завершения транзакций
```

`docker stop` (и `docker compose stop`) посылает PostgreSQL `SIGTERM` — это
штатное завершение: сервер дожидается конца текущих транзакций и корректно
закрывает файлы данных, «убивать» контейнер через `kill` не нужно. Пока `db`
остановлен, `api` продолжает работать, но `/api/v1/health` отвечает `503`
(`database: down`), а запросы к БД завершаются ошибкой; после `start db` пул
`pg` переподключается сам, пересоздавать `api` не требуется.

`restart: unless-stopped` не поднимает остановленный вручную контейнер: он
останется остановленным и после перезагрузки сервера, пока его не запустить
командой `start`/`up -d`. Удалять данные (каталог `PG_DATA_DIR`) не нужно:
`down` контейнеры удаляет, но данные на хосте не трогает.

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

Команды сборки и обновления на сервере — в корневом
[README.md](../README.md), раздел «Обновление на сервере».

Логи:

```bash
docker compose logs -f api
docker compose logs -f web
docker compose logs -f caddy    # выпуск/продление сертификатов, ошибки ACME
```

Смена `JWT_SECRET` разлогинивает всех: ранее выданные access-токены перестают
проверяться (refresh-токены в базе остаются, но приложение к ним вернётся только
после нового входа).

## Что дальше

- Мобильное приложение (Expo React Native + `expo-sqlite`): офлайн-синхронизация
  через уже готовые `GET /sync` и `GET /sync/modules/:moduleId/cards`.
- Общие типы DTO и генерация API-клиента из Swagger (`/api/docs-json`) — в
  `packages/`.

Схема данных — SQL-миграции в `../apps/api/db/migrations`.
