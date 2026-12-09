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


-- Модуль «20261209 - 3» создаётся, только если студент dubinskiyav существует.
INSERT INTO module (
    module_id,
    module_student_id,
    module_title,
    module_is_public,
    module_source_language_code,
    module_target_language_code
)
SELECT
    'd9222222-1111-4111-8111-000000000003'::uuid,
    s.student_id,
    '20261209 - 3',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения упр. 2A (1-6): одна карточка — одно предложение.
WITH loaded_exercise (card_id, term_source, term_target, position) AS (
    VALUES
        ('d9555555-1111-4111-8111-000000000001'::uuid, 'Я стараюсь избегать поездок по городу в час пик, когда движение такое интенсивное.', 'I try to avoid travelling around the city during rush hour when there is so much traffic.', 0),
        ('d9555555-1111-4111-8111-000000000002'::uuid, 'Я не люблю ездить на велосипеде по городу, если только там нет множества велосипедных дорожек. Мне так гораздо безопаснее.', 'I don''t like cycling in the city unless there are plenty of cycle lanes to use. I find it much safer.', 1),
        ('d9555555-1111-4111-8111-000000000003'::uuid, 'За небольшую дополнительную плату железнодорожный билет могут отправить на ваш домашний адрес.', 'For a small additional charge the train ticket can be sent to your home address.', 2),
        ('d9555555-1111-4111-8111-000000000004'::uuid, 'Важно, чтобы в городе ограничение скорости было низким, — так удаётся избежать аварий.', 'It''s important to keep the speed limit low in the city to avoid accidents.', 3),
        ('d9555555-1111-4111-8111-000000000005'::uuid, 'У меня есть проездной, который даёт безлимитные поездки по городу, так что я могу поехать куда захочу.', 'I have a travel pass which gives me unlimited travel around the city, so I can go wherever I want.', 4),
        ('d9555555-1111-4111-8111-000000000006'::uuid, 'Я нечасто беру такси, потому что это довольно дорого, но когда беру, всегда бронирую заранее.', 'I don''t often get a taxi as they are quite expensive, but when I do, I always book in advance.', 5)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_exercise c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261209 - 3'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


-- Модуль «20261209 - 5» создаётся, только если студент dubinskiyav существует.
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
    'd9222222-1111-4111-8111-000000000005'::uuid,
    s.student_id,
    '20261209 - 5',
    'Аудиоскрипт 6.04',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения аудиоскрипта 6.04 (B = Boris, T = Tonya):
-- одна карточка — одно предложение.
WITH loaded_audio (card_id, term_source, term_target, position) AS (
    VALUES
        ('d9666666-1111-4111-8111-000000000001'::uuid, 'Итак, Тоня, не расскажешь, как лучше всего осмотреть лондонские достопримечательности на общественном транспорте?', 'OK, so Tonya, could you tell us the best way to see the London sights using public transport?', 0),
        ('d9666666-1111-4111-8111-000000000002'::uuid, 'Как ты считаешь, какой вариант у нас лучший?', 'What do you think is our best option?', 1),
        ('d9666666-1111-4111-8111-000000000003'::uuid, 'Да, разумеется.', 'Yes, absolutely.', 2),
        ('d9666666-1111-4111-8111-000000000004'::uuid, 'Как я уже говорил вам раньше, я бы советовал вам прокатиться на речных катерах Thames Clipper.', 'As I was telling you earlier, I''d recommend you take the Thames Clipper river boats.', 3),
        ('d9666666-1111-4111-8111-000000000005'::uuid, 'Я имею в виду, что речных катеров очень много, но прогулочные круизы, рассчитанные на туристов, стоят гораздо дороже.', 'I mean, there are lots of different river boats, but the cruises designed for tourists are much more expensive.', 4),
        ('d9666666-1111-4111-8111-000000000006'::uuid, 'Thames Clipper — действительно хороший вариант, потому что по сути это общественный транспорт.', 'The Thames Clipper is really good because basically it''s public transport.', 5),
        ('d9666666-1111-4111-8111-000000000007'::uuid, 'То есть ты хочешь сказать, что Thames Clipper дешевле, верно?', 'So what you''re saying is the Thames Clipper is cheaper, right?', 6),
        ('d9666666-1111-4111-8111-000000000008'::uuid, 'Дешевле, чем круиз, да, верно.', 'Cheaper than a cruise, yes, that''s right.', 7),
        ('d9666666-1111-4111-8111-000000000009'::uuid, 'И самое замечательное, что отдельный билет покупать не нужно, так как это часть лондонской системы общественного транспорта.', 'And the great thing about it is that you don''t need to buy a special ticket as it''s part of London''s public transport system.', 8),
        ('d9666666-1111-4111-8111-000000000010'::uuid, 'Бронировать заранее не нужно: можно просто приложить проездной на входе и на выходе.', 'You don''t need to book in advance, you can just use your travel card to tap in and tap out.', 9),
        ('d9666666-1111-4111-8111-000000000011'::uuid, 'И на катер легко попасть.', 'And it''s easy to get on a boat.', 10),
        ('d9666666-1111-4111-8111-000000000012'::uuid, 'Нужно просто прийти на ближайшую станцию метро.', 'You just go to the nearest tube station.', 11),
        ('d9666666-1111-4111-8111-000000000013'::uuid, 'Извини, я не расслышал, что ты сказал про «приложить на входе и на выходе».', 'Sorry, I didn''t catch what you said about ''tap in and tap out''.', 12),
        ('d9666666-1111-4111-8111-000000000014'::uuid, 'Ах, да, конечно.', 'Oh, yes of course.', 13),
        ('d9666666-1111-4111-8111-000000000015'::uuid, 'Вы можете использовать проездной или банковскую карту: прикладываете её к билетному автомату, и с неё автоматически списывается стоимость поездки.', 'You can use your travel card or your bank card and just tap the ticket machine and it automatically takes the fare for your journey.', 14),
        ('d9666666-1111-4111-8111-000000000016'::uuid, 'А в конце поездки нужно ещё раз приложить карту.', 'You also have to tap out at the end of the journey.', 15),
        ('d9666666-1111-4111-8111-000000000017'::uuid, 'Понятно.', 'I see.', 16),
        ('d9666666-1111-4111-8111-000000000018'::uuid, 'Значит, нам не нужно бронировать заранее или покупать отдельный билет, действующий только на катер?', 'So we don''t have to book in advance or buy a special ticket that is valid just for the boat?', 17),
        ('d9666666-1111-4111-8111-000000000019'::uuid, 'Совершенно верно.', 'That''s right.', 18),
        ('d9666666-1111-4111-8111-000000000020'::uuid, 'Хорошо, отлично.', 'OK, that''s great.', 19),
        ('d9666666-1111-4111-8111-000000000021'::uuid, 'И где ты посоветуешь нам сесть на катер?', 'And where would you suggest we get the boat?', 20),
        ('d9666666-1111-4111-8111-000000000022'::uuid, 'Ну, есть два разных маршрута: один идёт вверх по реке, другой — вниз.', 'Well, there are two different routes – one which goes up the river and one which goes down.', 21),
        ('d9666666-1111-4111-8111-000000000023'::uuid, 'Вы можете сесть и выйти в любой момент, как в автобусе или поезде.', 'You can hop on and hop off at any point, just like you do with the bus or a train.', 22),
        ('d9666666-1111-4111-8111-000000000024'::uuid, 'Но у туристов очень популярен вариант сесть на катер у причала Вестминстер.', 'But a very popular option with visitors is to get the boat from Westminster Pier.', 23),
        ('d9666666-1111-4111-8111-000000000025'::uuid, 'Вы доезжаете на метро до Вестминстера, а дальше там есть указатели.', 'You take the tube to Westminster and it''s signposted from there.', 24),
        ('d9666666-1111-4111-8111-000000000026'::uuid, 'Извини, можешь повторить последнюю часть?', 'Sorry, can you just say that last bit again?', 25),
        ('d9666666-1111-4111-8111-000000000027'::uuid, 'Куда нам ехать на метро?', 'Where do we take the tube?', 26),
        ('d9666666-1111-4111-8111-000000000028'::uuid, 'До Вестминстера.', 'To Westminster.', 27),
        ('d9666666-1111-4111-8111-000000000029'::uuid, 'Оттуда можно дойти пешком до причала Вестминстер.', 'You can walk to Westminster Pier from there.', 28),
        ('d9666666-1111-4111-8111-000000000030'::uuid, 'Хорошо.', 'OK.', 29),
        ('d9666666-1111-4111-8111-000000000031'::uuid, 'И вы едете на катере прямо по реке до самого Гринвича.', 'And you take the boat right along the river all the way to Greenwich.', 30),
        ('d9666666-1111-4111-8111-000000000032'::uuid, 'Позвольте я уточню, правильно ли я всё понял.', 'So let me just check I''ve got this right.', 31),
        ('d9666666-1111-4111-8111-000000000033'::uuid, 'Значит, мы можем добраться на катере от причала Вестминстер до Гринвича.', 'So, we can take the boat from Westminster Pier to Greenwich.', 32),
        ('d9666666-1111-4111-8111-000000000034'::uuid, 'Да.', 'Yes.', 33),
        ('d9666666-1111-4111-8111-000000000035'::uuid, 'А по пути катер проходит мимо многих знаменитых достопримечательностей Лондона: вы увидите здание парламента, Лондонский мост, Тауэрский мост, проедете мимо театра «Глобус» и Саут-Бэнка.', 'And on the way, the boat passes many of London''s famous landmarks – you see the Houses of Parliament, London Bridge, Tower Bridge, you go past the Globe Theatre and the South Bank.', 34),
        ('d9666666-1111-4111-8111-000000000036'::uuid, 'А, иными словами, мы увидим почти всё.', 'Oh, in other words, we see nearly everything.', 35),
        ('d9666666-1111-4111-8111-000000000037'::uuid, 'Звучит здорово.', 'That sounds great.', 36),
        ('d9666666-1111-4111-8111-000000000038'::uuid, 'А катер какой?', 'And what''s the boat like?', 37),
        ('d9666666-1111-4111-8111-000000000039'::uuid, 'Сам катер довольно большой, и внутри можно сидеть.', 'The boat itself is quite big, and you can sit inside.', 38),
        ('d9666666-1111-4111-8111-000000000040'::uuid, 'Снаружи тоже можно, но там бывает многолюдно и ветрено.', 'You can sit outside, too, but it gets a bit crowded and it can be windy.', 39),
        ('d9666666-1111-4111-8111-000000000041'::uuid, 'А если зайти внутрь, там есть кафе и туалеты.', 'So if you go inside, there''s a café and toilets.', 40),
        ('d9666666-1111-4111-8111-000000000042'::uuid, 'Это очень удобно.', 'It''s very comfortable.', 41),
        ('d9666666-1111-4111-8111-000000000043'::uuid, 'И гида, который всё объясняет, там нет: можно просто взять туристическую карту со сведениями обо всех достопримечательностях и узнавать о них по ходу поездки.', 'And there''s no tour guide explaining everything, you can just get hold of a tourist map with information about all the landmarks and learn about them as you go along.', 42),
        ('d9666666-1111-4111-8111-000000000044'::uuid, 'Итак, я правильно понял?', 'So, have I got this right?', 43),
        ('d9666666-1111-4111-8111-000000000045'::uuid, 'Экскурсии с гидом нет.', 'There isn''t a guided tour.', 44),
        ('d9666666-1111-4111-8111-000000000046'::uuid, 'Верно, но всю информацию можно узнать и держать в телефоне.', 'That''s right, but you can find out all the information and have it on your phone.', 45),
        ('d9666666-1111-4111-8111-000000000047'::uuid, 'Да, думаю, нам больше подходит именно так.', 'Yes, I think we prefer that.', 46),
        ('d9666666-1111-4111-8111-000000000048'::uuid, 'Это просто отличный день, проведённый вне дома.', 'It''s a really fantastic day out.', 47),
        ('d9666666-1111-4111-8111-000000000049'::uuid, 'Я бы очень рекомендовал это, если погода хорошая.', 'I''d thoroughly recommend it if the weather is good.', 48)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_audio c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261209 - 5'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


-- Модуль «20261209 - 6» создаётся, только если студент dubinskiyav существует.
INSERT INTO module (
    module_id,
    module_student_id,
    module_title,
    module_is_public,
    module_source_language_code,
    module_target_language_code
)
SELECT
    'd9222222-1111-4111-8111-000000000006'::uuid,
    s.student_id,
    '20261209 - 6',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-фразы аудиоскрипта 6.04: только подчёркнутые в тексте выражения.
WITH loaded_phrases (card_id, term_source, term_target, position) AS (
    VALUES
        ('d9777777-1111-4111-8111-000000000001'::uuid, 'на общественном транспорте, пользуясь общественным транспортом', 'using public transport', 0),
        ('d9777777-1111-4111-8111-000000000002'::uuid, 'как я уже говорил вам раньше', 'As I was telling you earlier', 1),
        ('d9777777-1111-4111-8111-000000000003'::uuid, 'итак, вы хотите сказать, что …', 'So what you''re saying is …', 2),
        ('d9777777-1111-4111-8111-000000000004'::uuid, 'приложить карту на входе и на выходе (отметить начало и конец поездки)', 'tap in and tap out', 3),
        ('d9777777-1111-4111-8111-000000000005'::uuid, 'извините, я не расслышал(а), что вы сказали', 'Sorry, I didn''t catch what you said', 4),
        ('d9777777-1111-4111-8111-000000000006'::uuid, 'где вы посоветуете нам (сесть на катер)?', 'where would you suggest we (get the boat)?', 5),
        ('d9777777-1111-4111-8111-000000000007'::uuid, 'позвольте уточнить, правильно ли я всё понял', 'So let me just check I''ve got this right', 6),
        ('d9777777-1111-4111-8111-000000000008'::uuid, 'но вы можете узнать всю информацию и держать её в телефоне', 'but you can find out all the information and have it on your phone', 7)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_phrases c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261209 - 6'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


