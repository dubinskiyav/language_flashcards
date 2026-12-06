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
├─ language_flashcards_compose # Docker Compose: PostgreSQL, API, web, миграции
├─ apps/
│  ├─ api/                     # NestJS + pg (явный SQL), миграции в apps/api/db
│  ├─ web/                     # React + Vite (SPA), сборка в статику за nginx
│  └─ mobile/                  # Expo (SDK 58) + expo-router, SQLite-кэш модулей
└─ packages/                   # появится: общие типы и схемы
```

## Документация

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
`PATCH /auth/password` — смена пароля, `POST /auth/verify-email` — подтверждение
email по токену, `POST /auth/verify-email/resend` — повторное письмо),
`/api/v1/students/me` (`GET`/`PATCH` профиля, `POST /students/me/email-verification`),
`/api/v1/modules`
(CRUD модулей, каждый видит только свои), `/api/v1/modules/:moduleId/cards` и
`/api/v1/cards/:cardId` (CRUD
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

Подтверждение email: регистрация сразу выдаёт сессию, но адрес считается
неподтверждённым (`emailVerifiedAt: null`) — сайт показывает баннер со ссылкой
на профиль. Письмо со ссылкой `/verify-email?token=...` уходит автоматически
через SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`);
в compose письма принимает Mailpit, а при пустом `SMTP_HOST` ссылка пишется в
лог API. Токен одноразовый, в таблице `email_verification_token` хранится только
его SHA-256, срок жизни — `EMAIL_VERIFICATION_TTL_HOURS` (24 ч). Повторная
отправка ограничена `EMAIL_RESEND_COOLDOWN_SECONDS` (60 с) и лимитами по IP и
адресу. Смена email в профиле сбрасывает подтверждение и отправляет новое письмо.

Для защиты от массового создания аккаунтов включены простые in-memory лимиты
(`apps/api/src/security/rate-limit.guard.ts`): регистрация — 5 запросов за 10
минут с IP, вход — 10 в минуту, повторное письмо — 5 за 10 минут на IP и на
адрес, подтверждение — 20 за 10 минут. IP берётся с учётом `X-Forwarded-For`
(`trust proxy`), поэтому за nginx/Vite-прокси у каждого клиента свой счётчик.
Лимиты живут в памяти процесса — при нескольких экземплярах API их нужно
перенести в Redis.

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
авторизованных), `/modules/:moduleId` — карточки модуля, `/modules/:moduleId/study`
— изучение карточек, `/modules/:moduleId/edit` — редактирование модуля, `/login`,
`/register`, `/verify-email` (подтверждение email по ссылке из письма), `/profile`
(email и ник, статус подтверждения, пароль), `*` — 404. Если email не подтверждён,
над контентом показывается баннер, а в профиле — статус и кнопка «Отправить письмо
ещё раз».

Если сессия не восстанавливается, причину видно без отладчика: события
авторизации пишутся в консоль с префиксом `[auth]` и в кольцевой журнал
`localStorage['languageFlashcards.authLog']` (последние 50 записей, `src/utils/authLog.ts`).
На странице входа недавние сбои показываются в блоке «Почему снова просят пароль?» —
на телефоне это единственный способ увидеть причину без консоли. Что означают события:

- `refresh:fail` — сервер отказал в обмене токена; код и текст — в `details`
  (`401` — токен отозван, просрочен или предъявлен повторно);
- `refresh:network-error` — сервер недоступен, refresh-токен не тронут
  (следующая попытка пройдёт, это не разлогин);
- `refresh:server-error` — сервер ответил `5xx` (деплой, перегрузка, упавшая
  база): refresh-токен тоже не тронут, сессия остаётся;
- `refresh:ok` / `restore:ok` — сессия жива, восстановление прошло;
- `storage:refresh-token-changed` — refresh-токен сменила другая вкладка:
  повторная ротация того же токена в пределах окна допуска
  (`REFRESH_TOKEN_REUSE_GRACE_SECONDS`, по умолчанию 30 с) больше не считается
  кражей — сервер выдаёт новую пару и не отзывает остальные сессии. Вне окна
  повторное использование по-прежнему отзывает все токены студента;
- `request:401-after-refresh` — новый access-токен тоже не принят (например,
  сервер перезапущен с другим `JWT_SECRET`).

Сеть и сервер — не повод показывать форму входа: если refresh-токен не удалось
обменять из-за обрыва связи или ответа `5xx`, `restoreSession` возвращает
`unavailable`, и защищённые страницы показывают «Нет связи с сервером» с кнопкой
«Повторить» (`retryRestore` в `AuthProvider`). Токен при этом остаётся в
`localStorage`; на форму входа пользователь попадает только когда сервер явно
отказал в сессии (`400`/`401`).

Серверная сторона видна в логе API (`docker compose logs api`, строки со
`Refresh-токен`): в пределах окна допуска — `warn` о повторном использовании без
отзыва сессий, вне окна — `warn` об отзыве всех токенов студента. Там же видны
`Refresh-токен ... не найден` и `Истёк срок действия`. Окно допуска задаётся в
`.env` (`REFRESH_TOKEN_REUSE_GRACE_SECONDS`), `0` включает строгий режим.

Данные модулей и карточек на клиенте — TanStack Query: ключи в
`src/api/queryKeys.ts`, после мутаций инвалидируются список, детали модуля и его
карточки, чтобы счётчик карточек и порядок всегда были свежими.

Под каждой карточкой модуля есть кнопка «Изучать» — она открывает
`/modules/:moduleId/study`. Экран повторяет мобильный: свайп вверх — «изучено»,
вниз — «не изучено», под карточкой кнопки «Не изучено» (слева) и «Изучено»
(справа), счётчики «не изучено — осталось — изучено», кубок после круга. Текущая
позиция и оценки сохраняются на сервере в `card_progress`
(`GET/POST/PUT/DELETE /modules/:moduleId/progress*`), офлайн-режима в браузере нет.

Свайп работает и мышью, и пальцем: жест ведёт `src/study/FlashCard.tsx` на pointer
events. Чтобы мобильный браузер не отбирал жест под прокрутку страницы (жест
обрывался `pointercancel`, и карточка дёргалась, но не улетала), на карточке и её
скролле стоит `touch-action: none`, а во время касания компонент вешает на себя
`touchmove` с `passive: false` и гасит нативный скролл — текст карточки листается
вручную, по `scrollTop`.

Все поля пароля (вход, регистрация, профиль) — общий компонент
`src/components/PasswordField.tsx` с кнопкой «показать/скрыть»; на входе длина
не ограничивается, на регистрации и смене пароля — минимум 8 символов.

Термины карточки могут быть многострочными: в формах добавления и правки это
`textarea` (до 200 символов, переносы строк относятся к тексту), а в списке
переносы отображаются как есть (`white-space: pre-line`).

Озвучка — Web Speech API (`speechSynthesis`), без сервера и платных сервисов:
кнопка «Прослушать» стоит рядом с каждым термином в модуле и в правом верхнем
углу карточки изучения (читает видимую сторону). Повторное нажатие
останавливает чтение, переворот карточки и переход к следующей — тоже. Голоса
берутся из системы или браузера, поэтому их набор и качество зависят от
устройства; если браузер не умеет синтез речи, кнопки не показываются. Длинный
текст режется на фразы (Chrome обрывает реплики через ~15 секунд). Логика —
`src/speech/speech.ts`, кнопка — `src/components/SpeechButton.tsx`.

Диктовка в форме добавления карточки — тот же Web Speech API, но
`SpeechRecognition`: микрофон рядом с подписью поля вписывает распознанное на
место курсора; язык берётся из настроек модуля — тот же, что у кнопок перевода
и озвучки. В отличие от озвучки здесь нужен интернет: Chrome и Edge
отправляют запись на свои серверы; Firefox распознавание не поддерживает, и
кнопки там нет. Браузер сам закрывает сеанс по тишине или по лимиту времени —
пока пользователь не нажал «стоп», запись перезапускается, но после 5 секунд
тишины микрофон выключается сам. Логика —
`src/speech/dictation.ts`, кнопка — `src/components/DictationButton.tsx`.

## Mobile

`apps/mobile` — Expo (SDK 58) + expo-router + TypeScript. Основное хранилище
списка модулей — локальная SQLite (`expo-sqlite`); UI читает только её.
При запуске сначала показывается кэш, затем `GET /api/v1/modules` сверяется с
базой в одной транзакции (вставка/обновление изменившихся, удаление пропавших)
и список перечитывается из SQLite. Если сервер недоступен, остаётся кэш и
баннер «Повторить»; pull-to-refresh повторяет ту же синхронизацию.

```bash
cd apps/mobile
cp .env.example .env   # EXPO_PUBLIC_API_BASE_URL
npm install
npx expo start
npm run typecheck
```

Адрес API задаётся `EXPO_PUBLIC_API_BASE_URL`: прод —
`https://langflash.xyz/api/v1`; для отладки с телефона в той же
сети — `http://<IP-компьютера>:3000/api/v1` (в проде порт 3000 слушает только
`127.0.0.1`).

Вкладки: «Модули» (иконка списка), «Помощь» (справка: где добавлять модули
и карточки, как работают свайпы), «Настройки» (скачать все модули и карточки
на устройство — с картинками или без — и удалить локальные данные) и «Профиль»
(аватарка: инициалы ника/логина,
у гостя — иконка пользователя); вход — `/login`, регистрации в приложении нет
(аккаунты создаются в веб-версии). Профиль показывает логин, email и, если адрес
не подтверждён, напоминание подтвердить его в веб-версии. Access-токен хранится только
в памяти,
refresh — в `expo-secure-store`; при старте сессия восстанавливается через
`POST /api/v1/auth/refresh`, на `401` клиент один раз обновляет пару токенов и
повторяет запрос. Тап по модулю открывает изучение карточек: свайп вверх —
«изучена», вниз — «не выучена» (карточка исчезает сразу, без анимации), над
карточкой счётчики «не изучено — осталось —
изучено» (круг начинается с «не изучено = 0»), а в нижнем меню на этом экране
появляются «Очистить прогресс» (только для открытого модуля, без подтверждения)
и «Перечитать с сервера»: новые и изменённые на сервере карточки возвращаются
в «Осталось», прогресс остальных не трогается. В правом верхнем углу карточки
значок динамика читает видимую сторону голосом устройства (`expo-speech`,
без интернета), язык — из настроек модуля; переворот карточки и переход
к следующей останавливают чтение. Перед чтением приложение проверяет, что
в системе есть голос для языка, — иначе вместо чтения «чужим» голосом значок
показывает, что голос не установлен.
Подробности — [apps/mobile/README.md](apps/mobile/README.md).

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

Исключение (по договорённости для этого этапа): подтверждение email добавлено
прямо в `0001_initial_schema.sql` — колонка `student.student_email_verified_at`,
уникальный индекс `student_email_uq` по `lower(student_email)` и таблица
`email_verification_token`. На уже развёрнутую БД те же операторы применены
вручную (`ALTER TABLE`, `CREATE UNIQUE INDEX`, `CREATE TABLE`), существующие
аккаунты помечены подтверждёнными. Следующие изменения схемы — отдельной
миграцией `0002_...`.

## HTTPS и домен

Сайт открывается по адресу **https://langflash.xyz** (прежний
`https://flashcards.adubinskiy.ru` редиректит на новый домен). TLS терминирует
контейнер `caddy` (образ `caddy:2-alpine`): он получает и продлевает сертификаты
Let's Encrypt, редиректит `http://` на `https://` и проксирует запросы в `web:80`.
Конфигурация — `language_flashcards_compose/Caddyfile`, домены и почта — в
`language_flashcards_compose/.env`:

```dotenv
APP_DOMAIN=langflash.xyz
OLD_APP_DOMAIN=flashcards.adubinskiy.ru
ACME_EMAIL=admin@adubinskiy.ru
```

`www.langflash.xyz` редиректится на apex. На старом домене редирект не
безусловный: `/api/*` по-прежнему проксируется в `web:80`, потому что уже
установленные APK ходят на `https://flashcards.adubinskiy.ru/api/v1`, а 301/302
на POST превратился бы в GET без тела запроса. Сайт и `/downloads/` на старом
домене отдают 301 на новый.

Условия для выпуска сертификата:

- A-записи `langflash.xyz`, `www.langflash.xyz` и `flashcards.adubinskiy.ru`
  указывают на IP сервера (`dig +short langflash.xyz @8.8.8.8`);
- на сервере открыты 80/tcp и 443/tcp (80 нужен Let's Encrypt для проверки);
- 80/443 не заняты другим веб-сервером: `ss -ltnp | grep -E ':(80|443) '`.

Проверка:

```bash
curl -sI https://langflash.xyz | head -n 1                        # 200
curl -sI https://www.langflash.xyz | head -n 1                    # 301 → https://langflash.xyz/
curl -sI https://flashcards.adubinskiy.ru | head -n 1             # 301 → https://langflash.xyz/
curl -s  https://flashcards.adubinskiy.ru/api/v1/health           # 200 (API для старых APK)
docker compose logs -f caddy                                      # certificate obtained successfully
```

Сертификаты хранятся в docker-томе `caddy_data`, продление автоматическое;
подробности и действия при ошибках — в
[language_flashcards_compose/README.md](language_flashcards_compose/README.md),
раздел «HTTPS и домен».

