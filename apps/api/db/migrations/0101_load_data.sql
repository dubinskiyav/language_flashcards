-- 0101_load_data.sql
-- Тестовые данные для локальной проверки: студенты dubinskiyav / masterkey
-- (личные модули) и служебный system / masterkey (владелец общих модулей
-- Irregular/Popular verbs — см. 0102/0103), три модуля с карточками.
-- Модули видны только автору (флаг публичности в API пока не используется),
-- поэтому в общий список они не попадают.
--
-- Идемпотентно: студент ищется по логину, модули и карточки — с ON CONFLICT
-- DO NOTHING, поэтому повторное применение ничего не дублирует.
-- Хэш пароля — Argon2id с параметрами приложения (m=19456, t=2, p=1).

-- migrate:up
SET search_path = main, public;

-- Студент: если логин уже занят, пароль не перезаписываем.
-- Демо-аккаунт сразу считается подтверждённым (student_email_verified_at),
-- чтобы после сидирования не требовалось открывать письмо.
INSERT INTO student (
    student_id,
    student_login,
    student_email,
    student_email_verified_at,
    student_password_hash,
    student_nickname
)
VALUES (
    'a1111111-1111-4111-8111-000000000001',
    'dubinskiyav',
    'dubinskiyav@example.com',
    now(),
    '$argon2id$v=19$m=19456,t=2,p=1$L2Wn1DYTqF0pj7eXCuHe6w$dmJo1Y0LbH86sZ6Bt+u35If6AO96WSWf76KI3eX+2vA',
    'Дубинский'
)
ON CONFLICT (student_login) DO NOTHING;

-- Служебный аккаунт system / masterkey — владелец общих модулей
-- (Irregular verbs, Popular verbs). Email — из конфигурации деплоя
-- (ACME_EMAIL в .env). Аккаунт сразу считается подтверждённым.
INSERT INTO student (
    student_id,
    student_login,
    student_email,
    student_email_verified_at,
    student_password_hash,
    student_nickname
)
VALUES (
    'a1111111-1111-4111-8111-000000000002',
    'system',
    'admin@adubinskiy.ru',
    now(),
    '$argon2id$v=19$m=19456,t=2,p=1$L2Wn1DYTqF0pj7eXCuHe6w$dmJo1Y0LbH86sZ6Bt+u35If6AO96WSWf76KI3eX+2vA',
    'system'
)
ON CONFLICT (student_login) DO NOTHING;

-- Модули привязываются к реальному студенту с этим логином.
INSERT INTO module (module_id, module_student_id, module_title, module_description, module_is_public)
SELECT v.module_id, s.student_id, v.title, v.description, v.is_public
  FROM (
        VALUES
            ('a2222222-1111-4111-8111-000000000001'::uuid, 'Фрукты', 'Простые фрукты и ягоды', true),
            ('a2222222-1111-4111-8111-000000000002'::uuid, 'Животные', 'Домашние и дикие животные', true),
            ('a2222222-1111-4111-8111-000000000003'::uuid, 'Цвета', 'Базовые цвета', false)
       ) AS v(module_id, title, description, is_public)
  JOIN student s ON s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки: модуль находится по названию у того же студента.
WITH loaded_cards (card_id, module_title, term_source, term_target, position) AS (
    VALUES
        ('a3333333-1111-4111-8111-000000000001'::uuid, 'Фрукты', 'яблоко', 'apple', 0),
        ('a3333333-1111-4111-8111-000000000002'::uuid, 'Фрукты', 'банан', 'banana', 1),
        ('a3333333-1111-4111-8111-000000000003'::uuid, 'Фрукты', 'апельсин', 'orange', 2),
        ('a3333333-1111-4111-8111-000000000004'::uuid, 'Фрукты', 'груша', 'pear', 3),
        ('a3333333-1111-4111-8111-000000000005'::uuid, 'Фрукты', 'виноград', 'grape', 4),
        ('a3333333-1111-4111-8111-000000000006'::uuid, 'Фрукты', 'клубника', 'strawberry', 5),
        ('a3333333-1111-4111-8111-000000000007'::uuid, 'Фрукты', 'лимон', 'lemon', 6),
        ('a3333333-1111-4111-8111-000000000008'::uuid, 'Фрукты', 'персик', 'peach', 7),
        ('a3333333-1111-4111-8111-000000000009'::uuid, 'Животные', 'кошка', 'cat', 0),
        ('a3333333-1111-4111-8111-000000000010'::uuid, 'Животные', 'собака', 'dog', 1),
        ('a3333333-1111-4111-8111-000000000011'::uuid, 'Животные', 'птица', 'bird', 2),
        ('a3333333-1111-4111-8111-000000000012'::uuid, 'Животные', 'рыба', 'fish', 3),
        ('a3333333-1111-4111-8111-000000000013'::uuid, 'Животные', 'лошадь', 'horse', 4),
        ('a3333333-1111-4111-8111-000000000014'::uuid, 'Животные', 'корова', 'cow', 5),
        ('a3333333-1111-4111-8111-000000000015'::uuid, 'Животные', 'свинья', 'pig', 6),
        ('a3333333-1111-4111-8111-000000000016'::uuid, 'Животные', 'мышь', 'mouse', 7),
        ('a3333333-1111-4111-8111-000000000017'::uuid, 'Цвета', 'красный', 'red', 0),
        ('a3333333-1111-4111-8111-000000000018'::uuid, 'Цвета', 'синий', 'blue', 1),
        ('a3333333-1111-4111-8111-000000000019'::uuid, 'Цвета', 'зелёный', 'green', 2),
        ('a3333333-1111-4111-8111-000000000020'::uuid, 'Цвета', 'жёлтый', 'yellow', 3),
        ('a3333333-1111-4111-8111-000000000021'::uuid, 'Цвета', 'чёрный', 'black', 4),
        ('a3333333-1111-4111-8111-000000000022'::uuid, 'Цвета', 'белый', 'white', 5)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_cards c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = c.module_title
ON CONFLICT (card_module_id, card_position) DO NOTHING;

-- migrate:down
SET search_path = main, public;

-- Каскад по FK удалит карточки вместе с модулями.
DELETE FROM module
 WHERE module_id IN (
    'a2222222-1111-4111-8111-000000000001',
    'a2222222-1111-4111-8111-000000000002',
    'a2222222-1111-4111-8111-000000000003'
 );

-- Студент удаляется, только если его создал этот seed.
DELETE FROM student WHERE student_id = 'a1111111-1111-4111-8111-000000000001';

-- Служебный аккаунт system (удаляется последним: сначала модули, затем студент).
DELETE FROM student WHERE student_id = 'a1111111-1111-4111-8111-000000000002';
