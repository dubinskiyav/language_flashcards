-- 0001_initial_schema.sql
-- Начальная схема Language Flashcards.
-- Договорённости: см. ../../../Архитектура.md (именование table_field, таблицы в единственном числе).
-- Констрейнты и индексы: <таблица>_<поле>_pk / _fk / _ak / _uq / _ck / _idx (student_pk, module_student_fk, module_student_idx).
-- Миграция forward-only: изменять применённый файл нельзя, правки — отдельной миграцией.

-- migrate:up

-- все объекты создаются в схеме main (создаётся в 0000_create_schema.sql), без префиксов в именах
SET search_path = main, public;

-- ---------------------------------------------------------------------------
-- student (пользователи)
-- ---------------------------------------------------------------------------
CREATE TABLE student (
    student_id            UUID        NOT NULL DEFAULT gen_random_uuid(),
    student_login         TEXT        NOT NULL,
    student_password_hash TEXT        NOT NULL,
    student_nickname      TEXT,
    student_extra_data    BYTEA,
    student_created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    student_updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT student_pk PRIMARY KEY (student_id),
    CONSTRAINT student_login_uq UNIQUE (student_login)
);

COMMENT ON TABLE student IS 'Пользователи (студенты)';
COMMENT ON COLUMN student.student_id IS 'Первичный ключ';
COMMENT ON COLUMN student.student_login IS 'Логин, уникальный, регистрозависимый';
COMMENT ON COLUMN student.student_password_hash IS 'Хэш пароля (argon2id)';
COMMENT ON COLUMN student.student_nickname IS 'Ник';
COMMENT ON COLUMN student.student_extra_data IS 'Произвольные данные';
COMMENT ON COLUMN student.student_created_at IS 'Момент создания записи';
COMMENT ON COLUMN student.student_updated_at IS 'Момент последнего изменения';

-- ---------------------------------------------------------------------------
-- module (модули карточек)
-- ---------------------------------------------------------------------------
CREATE TABLE module (
    module_id          UUID        NOT NULL DEFAULT gen_random_uuid(),
    module_student_id  UUID        NOT NULL,
    module_title       TEXT        NOT NULL,
    module_description TEXT,
    module_is_public   BOOLEAN     NOT NULL DEFAULT false,
    module_extra_data  BYTEA,
    module_created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    module_updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT module_pk PRIMARY KEY (module_id),
    CONSTRAINT module_student_title_ak UNIQUE (module_student_id, module_title),
    CONSTRAINT module_student_fk FOREIGN KEY (module_student_id) REFERENCES student (student_id) ON DELETE CASCADE
);

COMMENT ON TABLE module IS 'Модули карточек';
COMMENT ON COLUMN module.module_id IS 'Первичный ключ';
COMMENT ON COLUMN module.module_student_id IS 'Автор модуля - ссылка на студента';
COMMENT ON COLUMN module.module_title IS 'Название модуля';
COMMENT ON COLUMN module.module_description IS 'Описание модуля';
COMMENT ON COLUMN module.module_is_public IS 'Доступен другим студентам';
COMMENT ON COLUMN module.module_extra_data IS 'Произвольные данные';
COMMENT ON COLUMN module.module_created_at IS 'Момент создания записи';
COMMENT ON COLUMN module.module_updated_at IS 'Момент последнего изменения';

-- ---------------------------------------------------------------------------
-- card (карточки)
-- ---------------------------------------------------------------------------
CREATE TABLE card (
    card_id         UUID        NOT NULL DEFAULT gen_random_uuid(),
    card_module_id  UUID        NOT NULL,
    card_term_ru    TEXT        NOT NULL,
    card_term_en    TEXT        NOT NULL,
    card_position   INTEGER     NOT NULL DEFAULT 0,
    card_extra_data BYTEA,
    card_created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    card_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT card_pk PRIMARY KEY (card_id),
    CONSTRAINT card_module_position_ak UNIQUE (card_module_id, card_position),
    CONSTRAINT card_module_fk FOREIGN KEY (card_module_id) REFERENCES module (module_id) ON DELETE CASCADE
);

COMMENT ON TABLE card IS 'Карточки модуля: русский и английский термин';
COMMENT ON COLUMN card.card_id IS 'Первичный ключ';
COMMENT ON COLUMN card.card_module_id IS 'Модуль карточки - ссылка на модуль';
COMMENT ON COLUMN card.card_term_ru IS 'Термин на русском';
COMMENT ON COLUMN card.card_term_en IS 'Термин на английском';
COMMENT ON COLUMN card.card_position IS 'Порядок карточки в модуле';
COMMENT ON COLUMN card.card_extra_data IS 'Произвольные данные';
COMMENT ON COLUMN card.card_created_at IS 'Момент создания записи';
COMMENT ON COLUMN card.card_updated_at IS 'Момент последнего изменения';

-- ---------------------------------------------------------------------------
-- study_session (сессии изучения; журнал всех сессий, не только последней)
-- ---------------------------------------------------------------------------
CREATE TABLE study_session (
    study_session_id              UUID        NOT NULL DEFAULT gen_random_uuid(),
    study_session_student_id      UUID        NOT NULL,
    study_session_module_id       UUID        NOT NULL,
    study_session_settings_json   JSONB       NOT NULL DEFAULT '{}'::JSONB,
    study_session_status          TEXT        NOT NULL DEFAULT 'active',
    study_session_queue_json      JSONB       NOT NULL DEFAULT '[]'::JSONB,
    study_session_current_card_id UUID,
    study_session_extra_data      BYTEA,
    study_session_started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    study_session_updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    study_session_finished_at     TIMESTAMPTZ,
    CONSTRAINT study_session_pk PRIMARY KEY (study_session_id),
    CONSTRAINT study_session_student_started_ak UNIQUE (study_session_student_id, study_session_started_at),
    CONSTRAINT study_session_student_fk FOREIGN KEY (study_session_student_id) REFERENCES student (student_id)  ON DELETE CASCADE,
    CONSTRAINT study_session_module_fk FOREIGN KEY (study_session_module_id) REFERENCES module (module_id) ON DELETE CASCADE,
    CONSTRAINT study_session_current_card_fk FOREIGN KEY (study_session_current_card_id) REFERENCES card (card_id) ON DELETE CASCADE,
    CONSTRAINT study_session_status_ck CHECK (study_session_status IN ('active', 'completed', 'abandoned'))
);

COMMENT ON TABLE study_session IS 'Сессия изучения модуля';
COMMENT ON COLUMN study_session.study_session_id IS 'Первичный ключ';
COMMENT ON COLUMN study_session.study_session_student_id IS 'Студент - ссылка';
COMMENT ON COLUMN study_session.study_session_module_id IS 'Изучаемый модуль - ссылка';
COMMENT ON COLUMN study_session.study_session_settings_json IS 'Настройки на момент старта: порядок карточек, первая сторона';
COMMENT ON COLUMN study_session.study_session_status IS 'Статус: active / completed / abandoned';
COMMENT ON COLUMN study_session.study_session_queue_json IS 'Очередь карточек, чтобы продолжить с того же места';
COMMENT ON COLUMN study_session.study_session_current_card_id IS 'Карточка, показанная в момент паузы - ссылка';
COMMENT ON COLUMN study_session.study_session_extra_data IS 'Произвольные данные';
COMMENT ON COLUMN study_session.study_session_started_at IS 'Момент начала сессии';
COMMENT ON COLUMN study_session.study_session_updated_at IS 'Момент последнего изменения';
COMMENT ON COLUMN study_session.study_session_finished_at IS 'Момент завершения сессии; NULL — сессия не завершена';

-- ---------------------------------------------------------------------------
-- study_session_card (результаты по карточкам в сессии)
-- ---------------------------------------------------------------------------
CREATE TABLE study_session_card (
    study_session_card_id             UUID        NOT NULL DEFAULT gen_random_uuid(),
    study_session_card_session_id     UUID        NOT NULL,
    study_session_card_card_id        UUID        NOT NULL,
    study_session_card_first_side     TEXT        NOT NULL,
    study_session_card_result         TEXT,
    study_session_card_attempts_known   INTEGER   NOT NULL DEFAULT 0,
    study_session_card_attempts_unknown INTEGER   NOT NULL DEFAULT 0,
    study_session_card_extra_data       BYTEA,
    study_session_card_last_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    study_session_card_updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT study_session_card_pk
        PRIMARY KEY (study_session_card_id),
    CONSTRAINT study_session_card_session_card_ak
        UNIQUE (study_session_card_session_id, study_session_card_card_id),
    CONSTRAINT study_session_card_session_fk FOREIGN KEY (study_session_card_session_id) REFERENCES study_session (study_session_id) ON DELETE CASCADE,
    CONSTRAINT study_session_card_card_fk FOREIGN KEY (study_session_card_card_id) REFERENCES card (card_id) ON DELETE CASCADE,
    CONSTRAINT study_session_card_first_side_ck CHECK (study_session_card_first_side IN ('ru', 'en')),
    CONSTRAINT study_session_card_result_ck CHECK (study_session_card_result IS NULL OR study_session_card_result IN ('known', 'unknown')),
    CONSTRAINT study_session_card_attempts_known_ck CHECK (study_session_card_attempts_known >= 0),
    CONSTRAINT study_session_card_attempts_unknown_ck CHECK (study_session_card_attempts_unknown >= 0)
);

COMMENT ON TABLE study_session_card IS 'Итог по каждой карточке внутри сессии; одна строка на карточку в сессии';
COMMENT ON COLUMN study_session_card.study_session_card_id IS 'Первичный ключ';
COMMENT ON COLUMN study_session_card.study_session_card_session_id IS 'Сессия → study_session.study_session_id';
COMMENT ON COLUMN study_session_card.study_session_card_card_id IS 'Карточка → card.card_id';
COMMENT ON COLUMN study_session_card.study_session_card_first_side IS 'Какой стороной показали карточку: ru / en';
COMMENT ON COLUMN study_session_card.study_session_card_result IS 'Итог: known / unknown; NULL — ответа ещё не было';
COMMENT ON COLUMN study_session_card.study_session_card_attempts_known IS 'Сколько раз ответили «знаю»';
COMMENT ON COLUMN study_session_card.study_session_card_attempts_unknown IS 'Сколько раз ответили «не знаю»';
COMMENT ON COLUMN study_session_card.study_session_card_extra_data IS 'Произвольные данные (BYTEA), задел на будущее';
COMMENT ON COLUMN study_session_card.study_session_card_last_seen_at IS 'Момент последнего показа карточки';
COMMENT ON COLUMN study_session_card.study_session_card_updated_at IS 'Момент последнего изменения (используется при синхронизации)';

-- ---------------------------------------------------------------------------
-- refresh_token (токены обновления сеанса)
-- ---------------------------------------------------------------------------
CREATE TABLE refresh_token (
    refresh_token_id         UUID        NOT NULL DEFAULT gen_random_uuid(),
    refresh_token_student_id UUID        NOT NULL,
    refresh_token_hash       TEXT        NOT NULL,
    refresh_token_extra_data BYTEA,
    refresh_token_expires_at TIMESTAMPTZ NOT NULL,
    refresh_token_revoked_at TIMESTAMPTZ,
    refresh_token_created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT refresh_token_pk PRIMARY KEY (refresh_token_id),
    CONSTRAINT refresh_token_student_fk FOREIGN KEY (refresh_token_student_id)
        REFERENCES student (student_id) ON DELETE CASCADE,
    CONSTRAINT refresh_token_hash_uq UNIQUE (refresh_token_hash)
);

COMMENT ON TABLE refresh_token IS 'Refresh-токены; хранится только хэш токена';
COMMENT ON COLUMN refresh_token.refresh_token_id IS 'Первичный ключ';
COMMENT ON COLUMN refresh_token.refresh_token_student_id IS 'Студент → student.student_id';
COMMENT ON COLUMN refresh_token.refresh_token_hash IS 'Хэш refresh-токена, уникальный';
COMMENT ON COLUMN refresh_token.refresh_token_extra_data IS 'Произвольные данные (BYTEA), задел на будущее';
COMMENT ON COLUMN refresh_token.refresh_token_expires_at IS 'Срок действия токена';
COMMENT ON COLUMN refresh_token.refresh_token_revoked_at IS 'Момент отзыва (logout); NULL — токен действует';
COMMENT ON COLUMN refresh_token.refresh_token_created_at IS 'Момент выдачи токена';

-- ---------------------------------------------------------------------------
-- Откат: удаляем таблицы в порядке, обратном зависимостям по FK.
-- SET search_path нужен потому, что down выполняется в отдельной сессии.
-- ---------------------------------------------------------------------------
-- migrate:down
SET search_path = main, public;

DROP TABLE IF EXISTS refresh_token;
DROP TABLE IF EXISTS study_session_card;
DROP TABLE IF EXISTS study_session;
DROP TABLE IF EXISTS card;
DROP TABLE IF EXISTS module;
DROP TABLE IF EXISTS student;

