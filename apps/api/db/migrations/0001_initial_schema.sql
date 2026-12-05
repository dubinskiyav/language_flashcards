-- 0001_initial_schema.sql
-- Начальная схема Language Flashcards.
-- Договорённости: см. ../../../Архитектура.md (именование table_field, таблицы в единственном числе).
-- Констрейнты и индексы: <таблица>_<поле>_pk / _fk / _ak / _uq / _ck / _idx (student_pk, module_student_fk, module_student_idx).
-- Миграция forward-only: после выпуска (прод) изменять применённый файл нельзя, правки — отдельной миграцией.
-- Пока схема не выпущена, 0001 можно править на месте и повторять DDL на dev-базе руками.

-- migrate:up

-- все объекты создаются в схеме main (создаётся в 0000_create_schema.sql), без префиксов в именах
SET search_path = main, public;

-- ---------------------------------------------------------------------------
-- language (справочник языков)
--
-- Коды — ISO 639-1 (две строчные латинские буквы). Новый язык — одна строка
-- в таблице, без правки схемы. Направление письма нужно для интерфейсов,
-- которые умеют показывать RTL-языки (арабский, иврит).
-- ---------------------------------------------------------------------------
CREATE TABLE language (
    language_code        TEXT NOT NULL,
    language_name_en     TEXT NOT NULL,
    language_name_native TEXT NOT NULL,
    language_dir         TEXT NOT NULL DEFAULT 'ltr',
    language_created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT language_pk PRIMARY KEY (language_code),
    CONSTRAINT language_code_ck CHECK (language_code ~ '^[a-z]{2,3}$'),
    CONSTRAINT language_dir_ck CHECK (language_dir IN ('ltr', 'rtl'))
);

COMMENT ON TABLE language IS 'Справочник языков: код ISO 639-1, названия и направление письма';
COMMENT ON COLUMN language.language_code IS 'Код языка по ISO 639-1 (ru, en, tr)';
COMMENT ON COLUMN language.language_name_en IS 'Название на английском (для интерфейса)';
COMMENT ON COLUMN language.language_name_native IS 'Название на самом языке';
COMMENT ON COLUMN language.language_dir IS 'Направление письма: ltr или rtl';
COMMENT ON COLUMN language.language_created_at IS 'Момент добавления языка';

-- Стартовый набор: добавлять языки можно обычным INSERT (интерфейса нет).
INSERT INTO language (language_code, language_name_en, language_name_native, language_dir) VALUES
    ('en', 'English', 'English', 'ltr'),
    ('ru', 'Russian', 'Русский', 'ltr'),
    ('tr', 'Turkish', 'Türkçe', 'ltr');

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
    student_source_language_code TEXT NOT NULL DEFAULT 'ru',
    student_target_language_code TEXT NOT NULL DEFAULT 'en',
    student_ui_locale           TEXT NOT NULL DEFAULT 'ru',
    student_extra_data        BYTEA,
    student_created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    student_updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT student_pk PRIMARY KEY (student_id),
    CONSTRAINT student_login_uq UNIQUE (student_login),
    CONSTRAINT student_source_language_fk FOREIGN KEY (student_source_language_code)
        REFERENCES language (language_code),
    CONSTRAINT student_target_language_fk FOREIGN KEY (student_target_language_code)
        REFERENCES language (language_code),
    CONSTRAINT student_ui_locale_fk FOREIGN KEY (student_ui_locale)
        REFERENCES language (language_code),
    CONSTRAINT student_languages_ck CHECK (student_source_language_code <> student_target_language_code)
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
COMMENT ON COLUMN student.student_source_language_code IS 'Язык изучения по умолчанию (с какой стороны карточка) → language.language_code';
COMMENT ON COLUMN student.student_target_language_code IS 'Язык перевода по умолчанию (куда переводим) → language.language_code';
COMMENT ON COLUMN student.student_ui_locale IS 'Язык интерфейса (ru, en) → language.language_code';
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
    module_source_language_code TEXT NOT NULL DEFAULT 'ru',
    module_target_language_code TEXT NOT NULL DEFAULT 'en',
    module_extra_data  BYTEA,
    module_created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    module_updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT module_pk PRIMARY KEY (module_id),
    CONSTRAINT module_student_title_ak UNIQUE (module_student_id, module_title),
    CONSTRAINT module_student_fk FOREIGN KEY (module_student_id) REFERENCES student (student_id) ON DELETE CASCADE,
    CONSTRAINT module_source_language_fk FOREIGN KEY (module_source_language_code)
        REFERENCES language (language_code),
    CONSTRAINT module_target_language_fk FOREIGN KEY (module_target_language_code)
        REFERENCES language (language_code),
    CONSTRAINT module_languages_ck CHECK (module_source_language_code <> module_target_language_code)
);

COMMENT ON TABLE module IS 'Модули карточек';
COMMENT ON COLUMN module.module_id IS 'Первичный ключ';
COMMENT ON COLUMN module.module_student_id IS 'Автор модуля - ссылка на студента';
COMMENT ON COLUMN module.module_title IS 'Название модуля';
COMMENT ON COLUMN module.module_description IS 'Описание модуля';
COMMENT ON COLUMN module.module_is_public IS 'Доступен другим студентам';
COMMENT ON COLUMN module.module_source_language_code IS 'Язык исходного термина (снимок на момент создания) → language.language_code';
COMMENT ON COLUMN module.module_target_language_code IS 'Язык перевода (снимок на момент создания) → language.language_code';
COMMENT ON COLUMN module.module_extra_data IS 'Произвольные данные';
COMMENT ON COLUMN module.module_created_at IS 'Момент создания записи';
COMMENT ON COLUMN module.module_updated_at IS 'Момент последнего изменения';

-- ---------------------------------------------------------------------------
-- file (изображения карточек)
--
-- Байты лежат в базе (BYTEA): отдельного файлового хранилища нет, а размер
-- ограничен лимитом API (2 МБ). Файл принадлежит ровно одной карточке
-- (card.card_file_id уникален), поэтому при удалении карточки он удаляется;
-- одинаковые байты, загруженные дважды, — две независимые строки.
-- ---------------------------------------------------------------------------
CREATE TABLE file (
    file_id         UUID        NOT NULL DEFAULT gen_random_uuid(),
    file_student_id UUID        NOT NULL,
    file_name       TEXT        NOT NULL,
    file_mime_type  TEXT        NOT NULL,
    file_size       INTEGER     NOT NULL,
    file_sha256     TEXT        NOT NULL,
    file_width      INTEGER,
    file_height     INTEGER,
    file_content    BYTEA       NOT NULL,
    file_created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT file_pk PRIMARY KEY (file_id),
    CONSTRAINT file_student_fk FOREIGN KEY (file_student_id) REFERENCES student (student_id) ON DELETE CASCADE,
    CONSTRAINT file_mime_type_ck CHECK (file_mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    CONSTRAINT file_size_ck CHECK (file_size > 0),
    -- Размеры нужны для плейсхолдера в интерфейсе; либо оба, либо ни одного.
    CONSTRAINT file_dimensions_ck CHECK (
        (file_width IS NULL) = (file_height IS NULL)
        AND (file_width IS NULL OR file_width > 0)
        AND (file_height IS NULL OR file_height > 0)
    )
);

-- Изображения студента: список файлов и подсчёт занятого места.
CREATE INDEX file_student_idx ON file (file_student_id);

COMMENT ON TABLE file IS 'Изображения карточек: байты в BYTEA, один файл — не больше одной карточки';
COMMENT ON COLUMN file.file_id IS 'Первичный ключ';
COMMENT ON COLUMN file.file_student_id IS 'Загрузивший студент → student.student_id';
COMMENT ON COLUMN file.file_name IS 'Исходное имя файла';
COMMENT ON COLUMN file.file_mime_type IS 'Тип содержимого (определён по сигнатуре, не по заголовку клиента)';
COMMENT ON COLUMN file.file_size IS 'Размер содержимого в байтах';
COMMENT ON COLUMN file.file_sha256 IS 'SHA-256 содержимого в hex — ETag для условных запросов';
COMMENT ON COLUMN file.file_width IS 'Ширина в пикселях; NULL — размеры не сообщены';
COMMENT ON COLUMN file.file_height IS 'Высота в пикселях; NULL — размеры не сообщены';
COMMENT ON COLUMN file.file_content IS 'Содержимое файла';
COMMENT ON COLUMN file.file_created_at IS 'Момент загрузки';
COMMENT ON INDEX file_student_idx IS 'Выборка изображений студента';

-- ---------------------------------------------------------------------------
-- card (карточки)
-- ---------------------------------------------------------------------------
CREATE TABLE card (
    card_id         UUID        NOT NULL DEFAULT gen_random_uuid(),
    card_module_id  UUID        NOT NULL,
    card_term_source TEXT       NOT NULL,
    card_term_target TEXT       NOT NULL,
    card_position   INTEGER     NOT NULL DEFAULT 0,
    card_file_id    UUID,
    card_extra_data BYTEA,
    card_created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    card_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT card_pk PRIMARY KEY (card_id),
    CONSTRAINT card_module_position_ak UNIQUE (card_module_id, card_position),
    -- Один файл — не больше одной карточки: повторно прикрепить изображение нельзя.
    CONSTRAINT card_file_ak UNIQUE (card_file_id),
    CONSTRAINT card_module_fk FOREIGN KEY (card_module_id) REFERENCES module (module_id) ON DELETE CASCADE,
    -- Удаление файла не должно ломать карточку: изображение просто пропадает.
    CONSTRAINT card_file_fk FOREIGN KEY (card_file_id) REFERENCES file (file_id) ON DELETE SET NULL
);

COMMENT ON TABLE card IS 'Карточки модуля: термины на языках модуля (source → target)';
COMMENT ON COLUMN card.card_id IS 'Первичный ключ';
COMMENT ON COLUMN card.card_module_id IS 'Модуль карточки - ссылка на модуль';
COMMENT ON COLUMN card.card_term_source IS 'Термин на исходном языке модуля (module_source_language_code)';
COMMENT ON COLUMN card.card_term_target IS 'Термин на языке перевода (module_target_language_code)';
COMMENT ON COLUMN card.card_position IS 'Порядок карточки в модуле';
COMMENT ON COLUMN card.card_file_id IS 'Изображение карточки → file.file_id; NULL — без изображения; уникально';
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
    card_progress_answered_at  TIMESTAMPTZ,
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
COMMENT ON COLUMN card_progress.card_progress_answered_at IS 'Момент последнего ответа по карточке; NULL — ответов не было (карточку только открывали)';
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
DROP TABLE IF EXISTS file;
DROP TABLE IF EXISTS module;
DROP TABLE IF EXISTS student;
DROP TABLE IF EXISTS language;

