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
    student_id                UUID        NOT NULL DEFAULT gen_random_uuid(),
    student_login             TEXT        NOT NULL,
    student_email             TEXT        NOT NULL,
    student_email_verified_at TIMESTAMPTZ,
    student_password_hash     TEXT        NOT NULL,
    student_nickname          TEXT,
    student_extra_data        BYTEA,
    student_created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    student_updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT student_pk PRIMARY KEY (student_id),
    CONSTRAINT student_login_uq UNIQUE (student_login)
);

-- Email уникален без учёта регистра: проверка в приложении нормализует значение,
-- но index по lower() страхует от дублей при прямых вставках в SQL.
CREATE UNIQUE INDEX student_email_uq ON student (lower(student_email));

COMMENT ON TABLE student IS 'Пользователи (студенты)';
COMMENT ON COLUMN student.student_id IS 'Первичный ключ';
COMMENT ON COLUMN student.student_login IS 'Логин, уникальный, регистрозависимый';
COMMENT ON COLUMN student.student_email IS 'Email, уникальный без учёта регистра';
COMMENT ON COLUMN student.student_email_verified_at IS 'Момент подтверждения email; NULL — адрес не подтверждён';
COMMENT ON COLUMN student.student_password_hash IS 'Хэш пароля (argon2id)';
COMMENT ON COLUMN student.student_nickname IS 'Ник';
COMMENT ON COLUMN student.student_extra_data IS 'Произвольные данные';
COMMENT ON COLUMN student.student_created_at IS 'Момент создания записи';
COMMENT ON COLUMN student.student_updated_at IS 'Момент последнего изменения';
COMMENT ON INDEX student_email_uq IS 'Уникальность email без учёта регистра';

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
-- card_progress (прогресс изучения карточек студентом)
-- ---------------------------------------------------------------------------
CREATE TABLE card_progress (
    card_progress_id           UUID        NOT NULL DEFAULT gen_random_uuid(),
    card_progress_student_id   UUID        NOT NULL,
    card_progress_module_id    UUID        NOT NULL,
    card_progress_card_id      UUID        NOT NULL,
    card_progress_is_learned   BOOLEAN     NOT NULL DEFAULT false,
    card_progress_is_unlearned BOOLEAN     NOT NULL DEFAULT false,
    card_progress_is_current   BOOLEAN     NOT NULL DEFAULT false,
    card_progress_extra_data   BYTEA,
    card_progress_created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    card_progress_updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT card_progress_pk PRIMARY KEY (card_progress_id),
    CONSTRAINT card_progress_student_card_uq UNIQUE (card_progress_student_id, card_progress_card_id),
    CONSTRAINT card_progress_student_fk FOREIGN KEY (card_progress_student_id) REFERENCES student (student_id) ON DELETE CASCADE,
    CONSTRAINT card_progress_module_fk FOREIGN KEY (card_progress_module_id) REFERENCES module (module_id) ON DELETE CASCADE,
    CONSTRAINT card_progress_card_fk FOREIGN KEY (card_progress_card_id) REFERENCES card (card_id) ON DELETE CASCADE
);

-- Одна «текущая» карточка на студента в модуле.
CREATE UNIQUE INDEX card_progress_current_uq ON card_progress (card_progress_student_id, card_progress_module_id) WHERE card_progress_is_current;

-- Прогресс модуля читается и сбрасывается целиком.
CREATE INDEX card_progress_student_module_idx ON card_progress (card_progress_student_id, card_progress_module_id);

COMMENT ON TABLE card_progress IS 'Прогресс изучения карточек: состояние карточки для конкретного студента';
COMMENT ON COLUMN card_progress.card_progress_id IS 'Первичный ключ';
COMMENT ON COLUMN card_progress.card_progress_student_id IS 'Студент → student.student_id';
COMMENT ON COLUMN card_progress.card_progress_module_id IS 'Модуль → module.module_id';
COMMENT ON COLUMN card_progress.card_progress_card_id IS 'Карточка → card.card_id';
COMMENT ON COLUMN card_progress.card_progress_is_learned IS 'Карточка отмечена выученной';
COMMENT ON COLUMN card_progress.card_progress_is_unlearned IS 'Карточка отмечена невыученной в текущем круге';
COMMENT ON COLUMN card_progress.card_progress_is_current IS 'Карточка показывалась последней: с неё продолжится изучение';
COMMENT ON COLUMN card_progress.card_progress_extra_data IS 'Произвольные данные';
COMMENT ON COLUMN card_progress.card_progress_created_at IS 'Момент создания записи';
COMMENT ON COLUMN card_progress.card_progress_updated_at IS 'Момент последнего изменения';
COMMENT ON INDEX card_progress_current_uq IS 'Только одна текущая карточка у студента в модуле';
COMMENT ON INDEX card_progress_student_module_idx IS 'Выборка прогресса студента по модулю';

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
-- email_verification_token (подтверждение email при регистрации)
-- ---------------------------------------------------------------------------
CREATE TABLE email_verification_token (
    email_verification_token_hash       TEXT        NOT NULL,
    email_verification_token_student_id UUID        NOT NULL,
    email_verification_token_email      TEXT        NOT NULL,
    email_verification_token_expires_at TIMESTAMPTZ NOT NULL,
    email_verification_token_consumed_at TIMESTAMPTZ,
    email_verification_token_created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT email_verification_token_pk PRIMARY KEY (email_verification_token_hash),
    CONSTRAINT email_verification_token_student_fk FOREIGN KEY (email_verification_token_student_id)
        REFERENCES student (student_id) ON DELETE CASCADE
);

CREATE INDEX email_verification_token_student_email_idx
    ON email_verification_token (email_verification_token_student_id, lower(email_verification_token_email));

COMMENT ON TABLE email_verification_token IS 'Одноразовые токены подтверждения email; хранится только хэш';
COMMENT ON COLUMN email_verification_token.email_verification_token_hash IS 'SHA-256 hex от токена из письма (первичный ключ)';
COMMENT ON COLUMN email_verification_token.email_verification_token_student_id IS 'Студент → student.student_id';
COMMENT ON COLUMN email_verification_token.email_verification_token_email IS 'Адрес, на который отправлено письмо (cooldown — по адресу, а не по студенту)';
COMMENT ON COLUMN email_verification_token.email_verification_token_expires_at IS 'Срок действия ссылки';
COMMENT ON COLUMN email_verification_token.email_verification_token_consumed_at IS 'Момент использования; NULL — токен ещё действует';
COMMENT ON COLUMN email_verification_token.email_verification_token_created_at IS 'Момент выдачи токена (для cooldown повторной отправки)';

-- ---------------------------------------------------------------------------
-- Откат: удаляем таблицы в порядке, обратном зависимостям по FK.
-- SET search_path нужен потому, что down выполняется в отдельной сессии.
-- ---------------------------------------------------------------------------
-- migrate:down
SET search_path = main, public;

DROP TABLE IF EXISTS email_verification_token;
DROP TABLE IF EXISTS refresh_token;
DROP TABLE IF EXISTS card_progress;
DROP TABLE IF EXISTS card;
DROP TABLE IF EXISTS module;
DROP TABLE IF EXISTS student;

