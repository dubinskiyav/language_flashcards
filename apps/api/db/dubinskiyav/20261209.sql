-- 20261209.sql

-- Модуль «20261209 - 1» создаётся, только если студент dubinskiyav существует.
INSERT INTO module (
    module_id,
    module_student_id,
    module_title,
    module_is_public,
    module_source_language_code,
    module_target_language_code
)
SELECT
    'd9222222-1111-4111-8111-000000000001'::uuid,
    s.student_id,
    '20261209 - 1',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-слова: привязка к модулю по (автор, название).
WITH loaded_cards (card_id, term_source, term_target, position) AS (
    VALUES
        ('d9333333-1111-4111-8111-000000000001'::uuid, 'передвигаться по городу', 'to get around the city', 0),
        ('d9333333-1111-4111-8111-000000000002'::uuid, 'общественный транспорт', 'public transport', 1),
        ('d9333333-1111-4111-8111-000000000003'::uuid, 'частный транспорт', 'private transport', 2),
        ('d9333333-1111-4111-8111-000000000004'::uuid, 'метро', 'subway', 3),
        ('d9333333-1111-4111-8111-000000000005'::uuid, 'трамвай', 'tram', 4),
        ('d9333333-1111-4111-8111-000000000006'::uuid, 'автобус', 'bus', 5),
        ('d9333333-1111-4111-8111-000000000007'::uuid, 'постоянно растущий (о выборе)', 'ever-growing', 6),
        ('d9333333-1111-4111-8111-000000000008'::uuid, 'каршеринг', 'car-sharing', 7),
        ('d9333333-1111-4111-8111-000000000009'::uuid, 'схема велопроката', 'bike-hire scheme', 8),
        ('d9333333-1111-4111-8111-000000000010'::uuid, 'электросамокат', 'e-scooter', 9),
        ('d9333333-1111-4111-8111-000000000011'::uuid, 'усилие', 'effort', 10),
        ('d9333333-1111-4111-8111-000000000012'::uuid, 'велосипедная дорожка', 'cycle lane', 11),
        ('d9333333-1111-4111-8111-000000000013'::uuid, 'ограничение скорости', 'speed limit', 12),
        ('d9333333-1111-4111-8111-000000000014'::uuid, 'тук-тук', 'tuk-tuk', 13),
        ('d9333333-1111-4111-8111-000000000015'::uuid, 'без вредных выбросов', 'pollution-free', 14),
        ('d9333333-1111-4111-8111-000000000016'::uuid, 'час пик', 'rush hour', 15),
        ('d9333333-1111-4111-8111-000000000017'::uuid, 'пробка, затор', 'traffic jam', 16),
        ('d9333333-1111-4111-8111-000000000018'::uuid, 'выхлопные газы', 'car fumes', 17),
        ('d9333333-1111-4111-8111-000000000019'::uuid, 'велопрокат, велошеринг', 'bike-share', 18),
        ('d9333333-1111-4111-8111-000000000020'::uuid, 'сокращать поток транспорта', 'to reduce traffic', 19),
        ('d9333333-1111-4111-8111-000000000021'::uuid, 'бронировать заранее', 'to book in advance', 20),
        ('d9333333-1111-4111-8111-000000000022'::uuid, 'безлимитные поездки', 'unlimited travel', 21),
        ('d9333333-1111-4111-8111-000000000023'::uuid, 'на определённый срок', 'for a set period of time', 22),
        ('d9333333-1111-4111-8111-000000000024'::uuid, 'дополнительная плата', 'additional charge', 23),
        ('d9333333-1111-4111-8111-000000000025'::uuid, 'быть заброшенным', 'to be abandoned', 24),
        ('d9333333-1111-4111-8111-000000000026'::uuid, 'экспат', 'expat', 25),
        ('d9333333-1111-4111-8111-000000000027'::uuid, 'парковка отеля', 'hotel parking', 26),
        ('d9333333-1111-4111-8111-000000000028'::uuid, 'багаж', 'baggage', 27),
        ('d9333333-1111-4111-8111-000000000029'::uuid, 'беспилотное такси', 'e-taxi without drivers', 28),
        ('d9333333-1111-4111-8111-000000000030'::uuid, 'удобный', 'convenient', 29),
        ('d9333333-1111-4111-8111-000000000031'::uuid, 'хотя', 'though', 30),
        ('d9333333-1111-4111-8111-000000000032'::uuid, 'иначе, в обратном случае', 'otherwise', 31),
        ('d9333333-1111-4111-8111-000000000033'::uuid, 'быть популярным среди', 'to be popular with', 32),
        ('d9333333-1111-4111-8111-000000000034'::uuid, 'уважать', 'to respect', 33),
        ('d9333333-1111-4111-8111-000000000035'::uuid, 'заранее', 'in advance', 34),
        ('d9333333-1111-4111-8111-000000000036'::uuid, 'в среднем', 'on average', 35),
        ('d9333333-1111-4111-8111-000000000037'::uuid, 'новоприбывший', 'newcomer', 36)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_cards c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261209 - 1'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


-- Модуль «20261209 - 2» создаётся, только если студент dubinskiyav существует.
INSERT INTO module (
    module_id,
    module_student_id,
    module_title,
    module_is_public,
    module_source_language_code,
    module_target_language_code
)
SELECT
    'd9222222-1111-4111-8111-000000000002'::uuid,
    s.student_id,
    '20261209 - 2',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения: одна карточка — одно предложение из текста.
WITH loaded_sentences (card_id, term_source, term_target, position) AS (
    VALUES
        ('d9444444-1111-4111-8111-000000000001'::uuid, 'В лучших туристических городах отличные системы общественного транспорта: поезда, метро, автобусы, лодки и трамваи, которые быстро и дёшево доставят вас туда, куда нужно.', 'The best tourist cities have excellent public transport systems: trains, subways, buses, boats and trams that can get you quickly and cheaply to where you want to go.', 0),
        ('d9444444-1111-4111-8111-000000000002'::uuid, 'По мере совершенствования технологий выбор вариантов постоянно растёт.', 'As technology improves, there''s an ever-growing menu of options.', 1),
        ('d9444444-1111-4111-8111-000000000003'::uuid, 'С появлением схем каршеринга и проката велосипедов меняются представления о том, что такое общественный, а что — частный транспорт.', 'With the introduction of car-sharing and bike-hire schemes, ideas about what is public and what is private transport are changing.', 2),
        ('d9444444-1111-4111-8111-000000000004'::uuid, 'Вот некоторые из наших любимых вариантов:', 'Here are some of our favourites:', 3),
        ('d9444444-1111-4111-8111-000000000005'::uuid, 'Дешевле такси, требуют меньше усилий, чем велосипед, и удобнее автобуса — электросамокаты стали популярными во многих городах.', 'Cheaper than taxis, less effort than a bike and more convenient than buses, electric scooters have become popular in many cities.', 4),
        ('d9444444-1111-4111-8111-000000000006'::uuid, 'Они отлично подходят для городов с плоским рельефом и хорошими велодорожками, таких как Амстердам и Копенгаген.', 'They can be great in cities which are flat and have good cycle lanes, like Amsterdam and Copenhagen.', 5),
        ('d9444444-1111-4111-8111-000000000007'::uuid, 'Однако они нравятся не всем, и число аварий растёт, особенно там, где водители самокатов не соблюдают ограничение скорости 20 км/ч.', 'They are not popular with everyone, though, and there have been increasing numbers of accidents, especially where riders don''t respect the 20 km/hour speed limits.', 6),
        ('d9444444-1111-4111-8111-000000000008'::uuid, 'Тук-туки, изначально появившиеся в Таиланде, сейчас популярны в городах по всему миру — от Камбоджи до Бангладеш, Гватемалы, Индии и Перу.', 'Originally from Thailand, tuk-tuks are now popular in cities around the world, from Cambodia to Bangladesh, Guatemala, India and Peru.', 7),
        ('d9444444-1111-4111-8111-000000000009'::uuid, 'Эти небольшие транспортные средства — отличный способ посмотреть город.', 'These small vehicles can be a great way to see a city.', 8),
        ('d9444444-1111-4111-8111-000000000010'::uuid, 'Лиссабон (Португалия) стал мировой столицей электротук-туков, поскольку их тук-туки электрические и не загрязняют окружающую среду.', 'Lisbon, Portugal has become the e-tuk capital of the world as their tuk tuks are electric and pollution-free.', 9),
        ('d9444444-1111-4111-8111-000000000011'::uuid, 'Один совет тем, кто едет на тук-туке: старайтесь избегать часа пик, иначе можно оказаться в пробке с выхлопными газами прямо в лицо!', 'One tip for taking a tuk-tuk — try to avoid rush hour, otherwise you might find yourself sitting in a traffic jam with car fumes in your face!', 10),
        ('d9444444-1111-4111-8111-000000000012'::uuid, 'Системы общественного велопроката очень помогли городам, которые стараются сократить поток транспорта на улицах.', 'Public bike-sharing systems have been great for cities trying to reduce the amount of traffic on their streets.', 11),
        ('d9444444-1111-4111-8111-000000000013'::uuid, 'Они оказались действительно успешными в таких городах, как Лондон, Дублин и Барселона.', 'They''ve been really successful in cities like London, Dublin and Barcelona.', 12),
        ('d9444444-1111-4111-8111-000000000014'::uuid, 'Бронировать заранее не нужно: часто небольшая плата даёт безлимитные поездки на определённый срок.', 'You don''t need to book in advance and often a small fee will give you unlimited travel for a set period of time.', 13),
        ('d9444444-1111-4111-8111-000000000015'::uuid, 'Но важно вернуть велосипед в этот срок, иначе придётся заплатить дополнительно.', 'But it''s important to return within that time or you have to pay an additional charge.', 14),
        ('d9444444-1111-4111-8111-000000000016'::uuid, 'В Китае эти схемы были настолько популярны, что в какой-то момент в китайских городах оказалось слишком много общественных велосипедов.', 'In China, the schemes were so popular that at one point, Chinese cities had far too many public bicycles.', 15),
        ('d9444444-1111-4111-8111-000000000017'::uuid, 'Велопрокатные компании обанкротились, и сотни тысяч велосипедов были брошены.', 'The bike-share companies failed and hundreds of thousands of bikes were abandoned.', 16),
        ('d9444444-1111-4111-8111-000000000018'::uuid, 'Парковка отеля находится довольно далеко от главного корпуса, и багаж перевозят на тук-туках.', 'The hotel parking is quite far from the main building and they carry the baggage by tuk-tuks.', 17),
        ('d9444444-1111-4111-8111-000000000019'::uuid, 'Беспилотные такси очень популярны в США.', 'E-taxi without drivers are very popular in the USA.', 18),
        ('d9444444-1111-4111-8111-000000000020'::uuid, 'Я знаю одного экспата, чья дочь и её друзья два года пользуются только электротакси.', 'I know one expat, whose daughter and her friends have used only e-taxi for 2 years.', 19),
        ('d9444444-1111-4111-8111-000000000021'::uuid, 'Я бы выбрал обычный велосипед, если бы жил в ЕС.', 'I would choose usual/ordinary bike if I lived in EU.', 20)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_sentences c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261209 - 2'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;

