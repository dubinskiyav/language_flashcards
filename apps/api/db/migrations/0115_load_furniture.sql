-- 0115_load_furniture.sql
-- Модуль «Furniture»: 30 английских слов на тему «Мебель» с переводом на русский.
-- Источник: https://www.native-english.ru/dictionary/set/9
--
-- Раскладка по модели карточек (card): исходная сторона (card_term_source) —
-- перевод на русском, сторона перевода (card_term_target) — английское слово.
-- Модуль привязывается к служебному студенту system (см. 0101_load_data.sql).
--
-- Идемпотентно: модуль ищется по (автор, название), карточки — с ON CONFLICT
-- DO NOTHING, поэтому повторное применение ничего не дублирует.

-- migrate:up
SET search_path = main, public;

-- Модуль создаётся, только если служебный студент system уже существует.
INSERT INTO module (
    module_id,
    module_student_id,
    module_title,
    module_description,
    module_is_public,
    module_source_language_code,
    module_target_language_code
)
SELECT
    'bc222222-1111-4111-8111-000000000001'::uuid,
    s.student_id,
    'Furniture',
    '30 английских слов на тему «Мебель»',
    true,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'system'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки привязываются к модулю по известному module_id (см. INSERT выше).
WITH loaded_cards (card_id, term_source, term_target, position) AS (
    VALUES
        ('bc333333-1111-4111-8111-000000000001'::uuid, 'кресло', 'armchair', 0),
        ('bc333333-1111-4111-8111-000000000002'::uuid, 'кровать', 'bed', 1),
        ('bc333333-1111-4111-8111-000000000003'::uuid, 'скамья', 'bench', 2),
        ('bc333333-1111-4111-8111-000000000004'::uuid, 'одеяло', 'blanket', 3),
        ('bc333333-1111-4111-8111-000000000005'::uuid, 'книжный шкаф', 'bookcase', 4),
        ('bc333333-1111-4111-8111-000000000006'::uuid, 'книжная полка', 'bookshelf', 5),
        ('bc333333-1111-4111-8111-000000000007'::uuid, 'шкаф', 'cabinet', 6),
        ('bc333333-1111-4111-8111-000000000008'::uuid, 'ковер', 'carpet', 7),
        ('bc333333-1111-4111-8111-000000000009'::uuid, 'стул', 'chair', 8),
        ('bc333333-1111-4111-8111-000000000010'::uuid, 'детская кроватка', 'cot', 9),
        ('bc333333-1111-4111-8111-000000000011'::uuid, 'кушетка', 'couch', 10),
        ('bc333333-1111-4111-8111-000000000012'::uuid, 'колыбель', 'cradle', 11),
        ('bc333333-1111-4111-8111-000000000013'::uuid, 'шкаф, буфет', 'cupboard', 12),
        ('bc333333-1111-4111-8111-000000000014'::uuid, 'занавески', 'curtains', 13),
        ('bc333333-1111-4111-8111-000000000015'::uuid, 'подушка', 'cushion', 14),
        ('bc333333-1111-4111-8111-000000000016'::uuid, 'шезлонг', 'deckchair', 15),
        ('bc333333-1111-4111-8111-000000000017'::uuid, 'стол', 'desk', 16),
        ('bc333333-1111-4111-8111-000000000018'::uuid, 'комод', 'dresser', 17),
        ('bc333333-1111-4111-8111-000000000019'::uuid, 'мебель', 'furniture', 18),
        ('bc333333-1111-4111-8111-000000000020'::uuid, 'гамак', 'hammock', 19),
        ('bc333333-1111-4111-8111-000000000021'::uuid, 'вешалка', 'hanger', 20),
        ('bc333333-1111-4111-8111-000000000022'::uuid, 'лампа', 'lamp', 21),
        ('bc333333-1111-4111-8111-000000000023'::uuid, 'зеркало', 'mirror', 22),
        ('bc333333-1111-4111-8111-000000000024'::uuid, 'коврик', 'rug', 23),
        ('bc333333-1111-4111-8111-000000000025'::uuid, 'полка', 'shelf', 24),
        ('bc333333-1111-4111-8111-000000000026'::uuid, 'диван', 'sofa', 25),
        ('bc333333-1111-4111-8111-000000000027'::uuid, 'стул', 'stool', 26),
        ('bc333333-1111-4111-8111-000000000028'::uuid, 'стол', 'table', 27),
        ('bc333333-1111-4111-8111-000000000029'::uuid, 'скатерть', 'tablecloth', 28),
        ('bc333333-1111-4111-8111-000000000030'::uuid, 'шкаф, гардероб', 'wardrobe', 29)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, 'bc222222-1111-4111-8111-000000000001'::uuid, c.term_source, c.term_target, c.position
  FROM loaded_cards c
ON CONFLICT (card_module_id, card_position) DO NOTHING;

-- migrate:down
SET search_path = main, public;

-- Каскад по FK удалит карточки вместе с модулем.
DELETE FROM module WHERE module_id = 'bc222222-1111-4111-8111-000000000001';
