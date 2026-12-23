-- 20261223.sql

-- Модуль «20261223 - 1» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000001223'::uuid,
    s.student_id,
    '20261223 - 1 - Conversation Cards',
    'Conversation Cards: категория и вопрос',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
-- ON CONFLICT без цели: модуль мог быть уже создан (в том числе с другим
-- названием после переименования), тогда повторная вставка просто пропускается.
ON CONFLICT DO NOTHING;

-- Карточки Conversation Cards (2026): 12 категорий (ru -> en) и 12 вопросов (ru -> en).
WITH loaded_cards (card_id, term_source, term_target, position) AS (
    VALUES
        ('ebbbbbbb-1111-4111-8111-000000000001'::uuid, 'Достижение', 'Achievement', 0),
        ('ebbbbbbb-1111-4111-8111-000000000002'::uuid, 'Личностный рост', 'Personal growth', 1),
        ('ebbbbbbb-1111-4111-8111-000000000003'::uuid, 'Отношения', 'Relationships', 2),
        ('ebbbbbbb-1111-4111-8111-000000000004'::uuid, 'Путешествия', 'Travel', 3),
        ('ebbbbbbb-1111-4111-8111-000000000005'::uuid, 'Покупка', 'Purchase', 4),
        ('ebbbbbbb-1111-4111-8111-000000000006'::uuid, 'Работа / Учёба', 'Work / Study', 5),
        ('ebbbbbbb-1111-4111-8111-000000000007'::uuid, 'Хобби', 'Hobby', 6),
        ('ebbbbbbb-1111-4111-8111-000000000008'::uuid, 'Особое событие', 'Special occasion', 7),
        ('ebbbbbbb-1111-4111-8111-000000000009'::uuid, 'Еда', 'Food', 8),
        ('ebbbbbbb-1111-4111-8111-000000000010'::uuid, 'Друзья', 'Friends', 9),
        ('ebbbbbbb-1111-4111-8111-000000000011'::uuid, 'Здоровье', 'Health', 10),
        ('ebbbbbbb-1111-4111-8111-000000000012'::uuid, 'Неожиданность', 'A surprise', 11),
        ('ebbbbbbb-1111-4111-8111-000000000013'::uuid, 'Каким был твой самый большой успех в этом году?', 'What was your best success this year?', 12),
        ('ebbbbbbb-1111-4111-8111-000000000014'::uuid, 'Как ты изменился или чему научился нового?', 'How did you change or learn something new?', 13),
        ('ebbbbbbb-1111-4111-8111-000000000015'::uuid, 'Ты познакомился с кем-то новым или провёл время с важными людьми?', 'Did you meet someone new or spend time with important people?', 14),
        ('ebbbbbbb-1111-4111-8111-000000000016'::uuid, 'Куда ты ездил? Что ты видел?', 'Where did you go? What did you see?', 15),
        ('ebbbbbbb-1111-4111-8111-000000000017'::uuid, 'Какую лучшую вещь ты купил в этом году?', 'What was the best thing you bought this year?', 16),
        ('ebbbbbbb-1111-4111-8111-000000000018'::uuid, 'Каким было твоё любимое задание или школьный проект?', 'What was your favourite task or school project?', 17),
        ('ebbbbbbb-1111-4111-8111-000000000019'::uuid, 'Какое новое хобби ты попробовал? Что тебе понравилось?', 'What new hobby did you try? What did you enjoy?', 18),
        ('ebbbbbbb-1111-4111-8111-000000000020'::uuid, 'Какой праздник или вечеринку ты запомнил?', 'What holiday or party did you remember?', 19),
        ('ebbbbbbb-1111-4111-8111-000000000021'::uuid, 'Какое самое вкусное блюдо ты попробовал в этом году?', 'What was the tastiest dish you tried this year?', 20),
        ('ebbbbbbb-1111-4111-8111-000000000022'::uuid, 'Кто помог тебе или рассмешил тебя в этом году?', 'Who helped you or made you laugh this year?', 21),
        ('ebbbbbbb-1111-4111-8111-000000000023'::uuid, 'Что ты делал, чтобы чувствовать себя хорошо и сильным?', 'What did you do to feel good and strong?', 22),
        ('ebbbbbbb-1111-4111-8111-000000000024'::uuid, 'Что неожиданного случилось с тобой?', 'What unexpected thing happened to you?', 23)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_cards c
  JOIN module m
    ON m.module_id = 'e9222222-1111-4111-8111-000000001223'::uuid
   AND m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


-- Модуль «20261223 - 2 - expressions» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000001224'::uuid,
    s.student_id,
    '20261223 - 2 - expressions',
    'expressions: начала предложений и ответы',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
-- ON CONFLICT без цели: модуль мог быть уже создан (в том числе с другим
-- названием после переименования), тогда повторная вставка просто пропускается.
ON CONFLICT DO NOTHING;

-- Карточки Conversation Cards (2026), часть 2: 12 начал предложений (ru -> en)
-- и 12 коротких ответов (ru -> en).
WITH loaded_cards (card_id, term_source, term_target, position) AS (
    VALUES
        ('ebcccccc-1111-4111-8111-000000000001'::uuid, 'Я отлично провёл время, когда…', 'I had a great time when...', 0),
        ('ebcccccc-1111-4111-8111-000000000002'::uuid, 'Я был очень рад, потому что…', 'I was really happy because...', 1),
        ('ebcccccc-1111-4111-8111-000000000003'::uuid, 'Моё любимое воспоминание — это…', 'My favourite memory is...', 2),
        ('ebcccccc-1111-4111-8111-000000000004'::uuid, 'Это было захватывающе / скучно / смешно.', 'It was exciting / boring / funny.', 3),
        ('ebcccccc-1111-4111-8111-000000000005'::uuid, 'Я попробовал… и это было весело!', 'I tried to... and it was fun!', 4),
        ('ebcccccc-1111-4111-8111-000000000006'::uuid, 'Я ездил в… со своим…', 'I went to... with my...', 5),
        ('ebcccccc-1111-4111-8111-000000000007'::uuid, 'Я купил… Это было дёшево / мило.', 'I bought... It was cheap / nice.', 6),
        ('ebcccccc-1111-4111-8111-000000000008'::uuid, 'Я научился…', 'I learned how to...', 7),
        ('ebcccccc-1111-4111-8111-000000000009'::uuid, 'Я встретил… Мы говорили о…', 'I met... We talked about...', 8),
        ('ebcccccc-1111-4111-8111-000000000010'::uuid, 'Самым лучшим было…', 'The best thing was...', 9),
        ('ebcccccc-1111-4111-8111-000000000011'::uuid, 'Я не ожидал этого, но…', 'I didn''t expect it, but...', 10),
        ('ebcccccc-1111-4111-8111-000000000012'::uuid, 'В следующем году я хочу…', 'Next year, I want to...', 11),
        ('ebcccccc-1111-4111-8111-000000000013'::uuid, 'Я научил свою жену пользоваться ИИ.', 'I taught my wife to use AI.', 12),
        ('ebcccccc-1111-4111-8111-000000000014'::uuid, 'Я улучшил свою технику плавания. Я стал плавать быстрее и лучше.', 'I have improved my swimming technique. I have started swimming faster and better.', 13),
        ('ebcccccc-1111-4111-8111-000000000015'::uuid, 'Это кажется недостижимым.', 'That seems unattainable.', 14),
        ('ebcccccc-1111-4111-8111-000000000016'::uuid, 'Я не начал никакого нового хобби.', 'I haven''t started any new hobby.', 15),
        ('ebcccccc-1111-4111-8111-000000000017'::uuid, 'Я катаюсь на лыжах. Я катался на лыжах на курорте Банное.', 'I go skiing. I was going skiing on Bannoe resort.', 16),
        ('ebcccccc-1111-4111-8111-000000000018'::uuid, 'Это весело.', 'It is fun.', 17),
        ('ebcccccc-1111-4111-8111-000000000019'::uuid, 'Я сделал прививку от гриппа.', 'I got a flu shot.', 18),
        ('ebcccccc-1111-4111-8111-000000000020'::uuid, 'вкусный, вкусно', 'tasty', 19),
        ('ebcccccc-1111-4111-8111-000000000021'::uuid, 'второе место моего сына на соревновании', 'my son''s second place in the competition', 20),
        ('ebcccccc-1111-4111-8111-000000000022'::uuid, 'Что-то точно было.', 'There was something for sure.', 21),
        ('ebcccccc-1111-4111-8111-000000000023'::uuid, 'Некоторые коллеги навредили мне.', 'Some colleagues have harmed me.', 22),
        ('ebcccccc-1111-4111-8111-000000000024'::uuid, 'награда / премия', 'a reward / bonus', 23)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_cards c
  JOIN module m
    ON m.module_id = 'e9222222-1111-4111-8111-000000001224'::uuid
   AND m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


-- Модуль «20261223 - 3 - sentences» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000001225'::uuid,
    s.student_id,
    '20261223 - 3 - sentences',
    'Итоги 2026 года: предложения из текста',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
-- ON CONFLICT без цели: модуль мог быть уже создан (в том числе с другим
-- названием после переименования), тогда повторная вставка просто пропускается.
ON CONFLICT DO NOTHING;

-- Карточки модуля 3: предложения из текста об итогах 2026 года (ru -> en).
WITH loaded_cards (card_id, term_source, term_target, position) AS (
    VALUES
        ('eddddddd-1111-4111-8111-000000000001'::uuid, 'Конфликт США и Ирана и кризис в Ормузском проливе: удары США по Ирану привели к закрытию Ормузского пролива и резкому скачку цен на нефть.', 'US–Iran conflict and the Strait of Hormuz crisis: US strikes on Iran led to the closure of the Strait of Hormuz and a spike in oil prices.', 0),
        ('eddddddd-1111-4111-8111-000000000002'::uuid, 'Другие региональные конфликты и волнения: протесты в Израиле, бунты во Франции, смена режима в Сербии и другие.', 'Other regional conflicts and unrest: protests in Israel, riots in France, a change of regime in Serbia, and others.', 1),
        ('eddddddd-1111-4111-8111-000000000003'::uuid, 'Промежуточные выборы в США: Демократическая партия одержала крупную победу — её часто называют «синей волной».', 'US midterm elections: the Democratic Party won a major victory — often called a “blue wave.”', 2),
        ('eddddddd-1111-4111-8111-000000000004'::uuid, 'Политические перемены в разных странах: смена премьер-министра Великобритании, конец эпохи Орбана в Венгрии, переизбрание Лулы в Бразилии и другие.', 'Political changes in different countries: a change of UK prime minister, the end of the Orbán era in Hungary, Lula’s re-election in Brazil, and others.', 3),
        ('eddddddd-1111-4111-8111-000000000005'::uuid, 'ИИ повсюду — и его противоречия: ИИ глубоко вошёл в повседневную жизнь, одновременно поднимая вопросы о замене рабочих мест, безопасности и регулировании.', 'AI everywhere — and its controversies: AI deeply entered everyday life, while raising questions about job replacement, safety and regulation.', 4),
        ('eddddddd-1111-4111-8111-000000000006'::uuid, 'Скандал с главой NVIDIA Дженсеном Хуангом: сообщается, что он оказался в центре скандала, связанного с подозрениями в шпионаже и утечками чипов, и ненадолго покинул свой пост.', 'NVIDIA CEO Jensen Huang scandal: reports say he was at the centre of a scandal involving espionage suspicions and chip leaks, and briefly left his post.', 5),
        ('eddddddd-1111-4111-8111-000000000007'::uuid, 'Экстремальная погода и стихийные бедствия: рекордная жара (ноябрьские температуры впервые превысили доиндустриальный уровень на 2°C), наводнения в Непале, землетрясения в Японии и Венесуэле, лесные пожары в Европе и другие.', 'Extreme weather and natural disasters: record heat (November temperatures exceeded pre-industrial levels by 2°C for the first time), floods in Nepal, earthquakes in Japan and Venezuela, wildfires in Europe, and others.', 6),
        ('eddddddd-1111-4111-8111-000000000008'::uuid, 'Вспышки болезней: Эбола в Демократической Республике Конго, эпидемия птичьего гриппа и другие.', 'Disease outbreaks: Ebola in the Democratic Republic of the Congo, a bird flu epidemic, and others.', 7),
        ('eddddddd-1111-4111-8111-000000000009'::uuid, 'Чемпионат мира по футболу 2026: Испания стала чемпионом.', '2026 FIFA World Cup: Spain became champion.', 8),
        ('eddddddd-1111-4111-8111-000000000010'::uuid, 'Исследование космоса: пилотируемая миссия «Артемида-2» успешно облетела Луну.', 'Space exploration: the crewed Artemis II mission successfully flew around the Moon.', 9),
        ('eddddddd-1111-4111-8111-000000000011'::uuid, 'Культурные события и события со звёздами: свадьба Тейлор Свифт и Трэвиса Келси, новый фильм о Джеймсе Бонде, смерть Долли Партон и другие.', 'Cultural and celebrity events: Taylor Swift and Travis Kelce’s wedding, a new James Bond film, the death of Dolly Parton, and others.', 10)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_cards c
  JOIN module m
    ON m.module_id = 'e9222222-1111-4111-8111-000000001225'::uuid
   AND m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


-- Модуль «20261223 - 4 - words» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000001226'::uuid,
    s.student_id,
    '20261223 - 4 - words',
    'Итоги 2026 года: слова и выражения из текста',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
-- ON CONFLICT без цели: модуль мог быть уже создан (в том числе с другим
-- названием после переименования), тогда повторная вставка просто пропускается.
ON CONFLICT DO NOTHING;

-- Карточки модуля 4: слова и выражения из текста об итогах 2026 года (ru -> en).
WITH loaded_cards (card_id, term_source, term_target, position) AS (
    VALUES
        ('eeeeeeee-1111-4111-8111-000000000001'::uuid, 'конфликт', 'conflict', 0),
        ('eeeeeeee-1111-4111-8111-000000000002'::uuid, 'геополитика', 'geopolitics', 1),
        ('eeeeeeee-1111-4111-8111-000000000003'::uuid, 'удары (по)', 'strikes (on)', 2),
        ('eeeeeeee-1111-4111-8111-000000000004'::uuid, 'закрытие', 'closure', 3),
        ('eeeeeeee-1111-4111-8111-000000000005'::uuid, 'резкий скачок цен на нефть', 'a spike in oil prices', 4),
        ('eeeeeeee-1111-4111-8111-000000000006'::uuid, 'волнения, беспокойство', 'unrest', 5),
        ('eeeeeeee-1111-4111-8111-000000000007'::uuid, 'протесты', 'protests', 6),
        ('eeeeeeee-1111-4111-8111-000000000008'::uuid, 'бунты, беспорядки', 'riots', 7),
        ('eeeeeeee-1111-4111-8111-000000000009'::uuid, 'смена режима', 'a change of regime', 8),
        ('eeeeeeee-1111-4111-8111-000000000010'::uuid, 'промежуточные выборы', 'midterm elections', 9),
        ('eeeeeeee-1111-4111-8111-000000000011'::uuid, 'победа', 'victory', 10),
        ('eeeeeeee-1111-4111-8111-000000000012'::uuid, '«синяя волна»', 'a “blue wave”', 11),
        ('eeeeeeee-1111-4111-8111-000000000013'::uuid, 'переизбрание', 're-election', 12),
        ('eeeeeeee-1111-4111-8111-000000000014'::uuid, 'противоречия, споры', 'controversies', 13),
        ('eeeeeeee-1111-4111-8111-000000000015'::uuid, 'повседневная жизнь', 'everyday life', 14),
        ('eeeeeeee-1111-4111-8111-000000000016'::uuid, 'замена рабочих мест', 'job replacement', 15),
        ('eeeeeeee-1111-4111-8111-000000000017'::uuid, 'регулирование', 'regulation', 16),
        ('eeeeeeee-1111-4111-8111-000000000018'::uuid, 'шпионаж', 'espionage', 17),
        ('eeeeeeee-1111-4111-8111-000000000019'::uuid, 'утечки чипов', 'chip leaks', 18),
        ('eeeeeeee-1111-4111-8111-000000000020'::uuid, 'покинуть свой пост', 'to leave one’s post', 19),
        ('eeeeeeee-1111-4111-8111-000000000021'::uuid, 'стихийные бедствия', 'natural disasters', 20),
        ('eeeeeeee-1111-4111-8111-000000000022'::uuid, 'рекордная жара', 'record heat', 21),
        ('eeeeeeee-1111-4111-8111-000000000023'::uuid, 'доиндустриальный уровень', 'pre-industrial levels', 22),
        ('eeeeeeee-1111-4111-8111-000000000024'::uuid, 'наводнение', 'flood', 23),
        ('eeeeeeee-1111-4111-8111-000000000025'::uuid, 'землетрясение', 'earthquake', 24),
        ('eeeeeeee-1111-4111-8111-000000000026'::uuid, 'лесные пожары', 'wildfires', 25),
        ('eeeeeeee-1111-4111-8111-000000000027'::uuid, 'вспышка болезни', 'a disease outbreak', 26),
        ('eeeeeeee-1111-4111-8111-000000000028'::uuid, 'эпидемия', 'epidemic', 27),
        ('eeeeeeee-1111-4111-8111-000000000029'::uuid, 'птичий грипп', 'bird flu', 28),
        ('eeeeeeee-1111-4111-8111-000000000030'::uuid, 'чемпион', 'champion', 29),
        ('eeeeeeee-1111-4111-8111-000000000031'::uuid, 'пилотируемая миссия', 'a crewed mission', 30),
        ('eeeeeeee-1111-4111-8111-000000000032'::uuid, 'исследование космоса', 'space exploration', 31),
        ('eeeeeeee-1111-4111-8111-000000000033'::uuid, 'свадьба', 'wedding', 32),
        ('eeeeeeee-1111-4111-8111-000000000034'::uuid, 'события со звёздами', 'celebrity events', 33)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_cards c
  JOIN module m
    ON m.module_id = 'e9222222-1111-4111-8111-000000001226'::uuid
   AND m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;



-- Модуль «How can you call this year?» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000001227'::uuid,
    s.student_id,
    '20261223 - 5 - How can you call this year?',
    'Как назвать этот год?',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
-- ON CONFLICT без цели: модуль мог быть уже создан (в том числе с другим
-- названием после переименования), тогда повторная вставка просто пропускается.
ON CONFLICT DO NOTHING;

-- Карточки модуля «How can you call this year?»: 12 слов (ru -> en),
-- 12 определений до тире (ru -> en) и 12 примеров после тире (ru -> en).
WITH loaded_cards (card_id, term_source, term_target, position) AS (
    VALUES
        ('efffffff-1111-4111-8111-000000000001'::uuid, 'потрясающий, удивительный', 'amazing', 0),
        ('efffffff-1111-4111-8111-000000000002'::uuid, 'смешной, забавный', 'funny', 1),
        ('efffffff-1111-4111-8111-000000000003'::uuid, 'особенный', 'special', 2),
        ('efffffff-1111-4111-8111-000000000004'::uuid, 'занятой, загруженный', 'busy', 3),
        ('efffffff-1111-4111-8111-000000000005'::uuid, 'трудный, сложный', 'difficult', 4),
        ('efffffff-1111-4111-8111-000000000006'::uuid, 'утомительный', 'tiring', 5),
        ('efffffff-1111-4111-8111-000000000007'::uuid, 'захватывающий, волнительный', 'exciting', 6),
        ('efffffff-1111-4111-8111-000000000008'::uuid, 'интересный', 'interesting', 7),
        ('efffffff-1111-4111-8111-000000000009'::uuid, 'незабываемый', 'unforgettable', 8),
        ('efffffff-1111-4111-8111-000000000010'::uuid, 'счастливый, довольный', 'happy', 9),
        ('efffffff-1111-4111-8111-000000000011'::uuid, 'расслабляющий, спокойный', 'relaxing', 10),
        ('efffffff-1111-4111-8111-000000000012'::uuid, 'замечательный, чудесный', 'wonderful', 11),
        ('efffffff-1111-4111-8111-000000000013'::uuid, 'очень хороший', 'very good', 12),
        ('efffffff-1111-4111-8111-000000000014'::uuid, 'заставляет смеяться', 'makes you laugh', 13),
        ('efffffff-1111-4111-8111-000000000015'::uuid, 'важный', 'important', 14),
        ('efffffff-1111-4111-8111-000000000016'::uuid, 'много работы', 'a lot of work', 15),
        ('efffffff-1111-4111-8111-000000000017'::uuid, 'непросто, нелёгкий', 'not easy', 16),
        ('efffffff-1111-4111-8111-000000000018'::uuid, 'заставляет уставать', 'makes you tired', 17),
        ('efffffff-1111-4111-8111-000000000019'::uuid, 'полон веселья и нового', 'full of fun and new things', 18),
        ('efffffff-1111-4111-8111-000000000020'::uuid, 'хочется узнать больше', 'you want to know more', 19),
        ('efffffff-1111-4111-8111-000000000021'::uuid, 'ты никогда не забудешь', 'you will never forget', 20),
        ('efffffff-1111-4111-8111-000000000022'::uuid, 'чувствовать себя хорошо', 'feeling good', 21),
        ('efffffff-1111-4111-8111-000000000023'::uuid, 'спокойно и приятно', 'calm and nice', 22),
        ('efffffff-1111-4111-8111-000000000024'::uuid, 'очень мило, очень приятно', 'very nice', 23),
        ('efffffff-1111-4111-8111-000000000025'::uuid, 'Это был потрясающий год!', 'It was an amazing year!', 24),
        ('efffffff-1111-4111-8111-000000000026'::uuid, 'Смешной момент с друзьями.', 'A funny moment with friends.', 25),
        ('efffffff-1111-4111-8111-000000000027'::uuid, 'Особенный день.', 'A special day.', 26),
        ('efffffff-1111-4111-8111-000000000028'::uuid, 'Я был очень занят в школе.', 'I was very busy at school.', 27),
        ('efffffff-1111-4111-8111-000000000029'::uuid, 'Это был трудный месяц.', 'It was a difficult month.', 28),
        ('efffffff-1111-4111-8111-000000000030'::uuid, 'Утомительная неделя.', 'A tiring week.', 29),
        ('efffffff-1111-4111-8111-000000000031'::uuid, 'Захватывающая поездка.', 'An exciting trip.', 30),
        ('efffffff-1111-4111-8111-000000000032'::uuid, 'Интересная книга.', 'An interesting book.', 31),
        ('efffffff-1111-4111-8111-000000000033'::uuid, 'Незабываемая поездка.', 'An unforgettable trip.', 32),
        ('efffffff-1111-4111-8111-000000000034'::uuid, 'Я был доволен своими результатами.', 'I was happy with my results.', 33),
        ('efffffff-1111-4111-8111-000000000035'::uuid, 'Расслабляющий, спокойный отпуск.', 'A relaxing holiday.', 34),
        ('efffffff-1111-4111-8111-000000000036'::uuid, 'Замечательный год.', 'A wonderful year.', 35)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_cards c
  JOIN module m
    ON m.module_id = 'e9222222-1111-4111-8111-000000001227'::uuid
   AND m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


-- Модуль «Happy Xmas (War Is Over) — John Lennon» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000001228'::uuid,
    s.student_id,
    '20261223 - 6 - Happy Xmas (War Is Over) — John Lennon',
    'Happy Xmas (War Is Over) — John Lennon: строки песни (ru -> en)',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
-- ON CONFLICT без цели: модуль мог быть уже создан (в том числе с другим
-- названием после переименования), тогда повторная вставка просто пропускается.
ON CONFLICT DO NOTHING;

-- Карточки модуля «Happy Xmas (War Is Over) — John Lennon»: строка песни
-- с подставленными словами по-русски (ru) -> та же строка по-английски (en).
WITH loaded_cards (card_id, term_source, term_target, position) AS (
    VALUES
        ('efaaaaaa-1111-4111-8111-000000000001'::uuid, 'Итак, это Рождество, а что ты сделал?', 'So this is Christmas, and what have you done?', 0),
        ('efaaaaaa-1111-4111-8111-000000000002'::uuid, 'Ещё один год позади, а новый только начался.', 'Another year over, and a new one just begun.', 1),
        ('efaaaaaa-1111-4111-8111-000000000003'::uuid, 'Итак, это Рождество, надеюсь, тебе весело,', 'And so this is Christmas, I hope you have fun,', 2),
        ('efaaaaaa-1111-4111-8111-000000000004'::uuid, 'Близкие и дорогие, старые и молодые.', 'The near and the dear ones, the old and the young.', 3),
        ('efaaaaaa-1111-4111-8111-000000000005'::uuid, 'Очень весёлого Рождества и счастливого Нового года,', 'A very merry Christmas and a happy New Year,', 4),
        ('efaaaaaa-1111-4111-8111-000000000006'::uuid, 'Будем надеяться, он будет хорошим, без всякого страха.', 'Let''s hope it''s a good one, without any fear.', 5),
        ('efaaaaaa-1111-4111-8111-000000000007'::uuid, 'Итак, это Рождество — для слабых и для сильных,', 'And so this is Christmas, for weak and for strong,', 6),
        ('efaaaaaa-1111-4111-8111-000000000008'::uuid, 'Для богатых и для бедных дорога так длинна.', 'For rich and the poor ones, the road is so long.', 7),
        ('efaaaaaa-1111-4111-8111-000000000009'::uuid, 'Итак, счастливого Рождества — для чёрных и для белых,', 'And so happy Christmas, for black and for white,', 8),
        ('efaaaaaa-1111-4111-8111-000000000010'::uuid, 'Для жёлтых и красных — давайте остановим всю борьбу.', 'For yellow and red ones, let''s stop all the fight.', 9),
        ('efaaaaaa-1111-4111-8111-000000000011'::uuid, 'Очень весёлого Рождества и счастливого Нового года,', 'A very merry Christmas and a happy New Year,', 10),
        ('efaaaaaa-1111-4111-8111-000000000012'::uuid, 'Будем надеяться, он будет хорошим, без всякого страха.', 'Let''s hope it''s a good one, without any fear.', 11),
        ('efaaaaaa-1111-4111-8111-000000000013'::uuid, 'Война окончена, если ты этого хочешь,', 'War is over, if you want it,', 12),
        ('efaaaaaa-1111-4111-8111-000000000014'::uuid, 'Война окончена теперь.', 'War is over now.', 13)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_cards c
  JOIN module m
    ON m.module_id = 'e9222222-1111-4111-8111-000000001228'::uuid
   AND m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


