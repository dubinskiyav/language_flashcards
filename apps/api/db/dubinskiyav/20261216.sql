-- 20261216.sql

-- Модуль «20261216 - 1» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000000001'::uuid,
    s.student_id,
    '20261216 - 1',
    'Фразы: подтверждение понимания, уточнение и просьба повторить',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-фразы: подтверждение понимания / просьба уточнить / просьба повторить.
WITH loaded_cards (card_id, term_source, term_target, position) AS (
    VALUES
        ('e9333333-1111-4111-8111-000000000001'::uuid, 'итак, ты говоришь …', 'So you''re saying …', 0),
        ('e9333333-1111-4111-8111-000000000002'::uuid, 'итак, что ты имеешь в виду это …', 'So what you mean is …', 1),
        ('e9333333-1111-4111-8111-000000000003'::uuid, 'другими словами, …', 'In other words, …', 2),
        ('e9333333-1111-4111-8111-000000000004'::uuid, 'если я правильно понял, …', 'If I''ve got this right, …', 3),
        ('e9333333-1111-4111-8111-000000000005'::uuid, 'итак, я правильно понял, …?', 'So have I got this right, …?', 4),
        ('e9333333-1111-4111-8111-000000000006'::uuid, 'позвольте мне (просто) уточнить, …', 'So let me (just) check …', 5),
        ('e9333333-1111-4111-8111-000000000007'::uuid, 'я не понимаю, что ты говоришь', 'I don''t get what you''re saying.', 6),
        ('e9333333-1111-4111-8111-000000000008'::uuid, 'если я понял корректно, что ты хочешь сказать это …', 'If I''ve understood correctly, what you''re saying is …', 7),
        ('e9333333-1111-4111-8111-000000000009'::uuid, 'прояснять, уточнять', 'to clarify', 8),
        ('e9333333-1111-4111-8111-000000000010'::uuid, 'можете вы (просто) сказать этот последний кусок снова?', 'Can you (just) say that last bit again?', 9),
        ('e9333333-1111-4111-8111-000000000011'::uuid, 'не могли бы вы (просто) пройтись сковзь эти эти варианты еще раз, пожалуйста?', 'Could you (just) go through those options again please?', 10),
        ('e9333333-1111-4111-8111-000000000012'::uuid, 'я не уловил / не понял, что вы сказали о …', 'I didn''t catch/understand what you said about …', 11),
        ('e9333333-1111-4111-8111-000000000013'::uuid, 'можете (просто) повторить ту часть о …?', 'Can you (just) repeat the bit about …?', 12),
        ('e9333333-1111-4111-8111-000000000014'::uuid, 'можно мне просто спросить вас …?', 'Can I just ask you …?', 13),
        ('e9333333-1111-4111-8111-000000000015'::uuid, 'не могли бы вы просто сказать мне …?', 'Could you just tell me …?', 14),
        ('e9333333-1111-4111-8111-000000000016'::uuid, 'можете вы просто сказать эту последнюю часть ещё раз, пожалуйста?', 'Can you just say that last bit again, please?', 15)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_cards c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261216 - 1'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


-- Модуль «20261216 - 2» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000000002'::uuid,
    s.student_id,
    '20261216 - 2',
    'Упр. 1 - диалоги',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения упр. 1 (1-8): одна карточка — одна реплика диалога.
WITH loaded_sentences (card_id, term_source, term_target, position) AS (
    VALUES
        ('e9444444-1111-4111-8111-000000000001'::uuid, 'Есть четыре разных вида билетов, которые можно купить: 24-часовой проездной, семейный билет, билет «hop-on, hop-off» (с возможностью входить и выходить) или сезонный билет.', 'There are four different types of tickets you can get: a 24-hour pass, a family ticket, a hop-on, hop-off ticket or a seasonal ticket.', 0),
        ('e9444444-1111-4111-8111-000000000002'::uuid, 'Извините, не могли бы вы просто ещё раз перечислить эти варианты?', 'Sorry, could you just go through those options again please?', 1),
        ('e9444444-1111-4111-8111-000000000003'::uuid, 'Это стоит 20 фунтов, и это четырёхчасовая экскурсия без остановок.', 'It costs £20 and it''s a four-hour non-stop tour.', 2),
        ('e9444444-1111-4111-8111-000000000004'::uuid, 'Я не расслышал, что вы сказали о стоимости.', 'I didn''t catch what you said about the cost.', 3),
        ('e9444444-1111-4111-8111-000000000005'::uuid, 'Аудиогид можно скачать, и он доступен на одиннадцати разных языках.', 'The guide is downloadable and comes in eleven different languages.', 4),
        ('e9444444-1111-4111-8111-000000000006'::uuid, 'Можете просто повторить ту часть, где говорится, на скольких языках?', 'Can you just repeat the bit about how many languages?', 5),
        ('e9444444-1111-4111-8111-000000000007'::uuid, 'Экскурсия начинается в 20:00.', 'The tour starts at 20.00.', 6),
        ('e9444444-1111-4111-8111-000000000008'::uuid, 'Итак, я правильно понял? Она отправляется в 8 вечера.', 'So, have I got this right …? It leaves at 8 p.m.', 7),
        ('e9444444-1111-4111-8111-000000000009'::uuid, 'На катере нельзя купить еду или напитки.', 'You can''t buy food or drink on the boat.', 8),
        ('e9444444-1111-4111-8111-000000000010'::uuid, 'Итак, другими словами, нам нужно взять свою еду.', 'So in other words, we have to bring our own food.', 9),
        ('e9444444-1111-4111-8111-000000000011'::uuid, 'Вы можете купить билет или просто воспользоваться банковской картой, хотя за это может взиматься дополнительная плата.', 'You can buy a ticket or just use your bank card, although you might be charged an extra fee for that.', 10),
        ('e9444444-1111-4111-8111-000000000012'::uuid, 'Я не понимаю, что вы говорите о дополнительной плате.', 'I don''t get what you''re saying about the extra fee.', 11),
        ('e9444444-1111-4111-8111-000000000013'::uuid, 'Катер отправляется ровно в 7 утра, но вам нужно быть здесь за тридцать минут до этого.', 'The boat leaves promptly at 7 a.m., but you need to be here thirty minutes before.', 12),
        ('e9444444-1111-4111-8111-000000000014'::uuid, 'Итак, если я правильно понял, нам нужно быть здесь к 6:30 утра.', 'So, if I''ve understood correctly, we have to be here by 6.30 a.m.', 13),
        ('e9444444-1111-4111-8111-000000000015'::uuid, 'По пути остановок нет.', 'There are no stops on the way.', 14),
        ('e9444444-1111-4111-8111-000000000016'::uuid, 'Позвольте просто уточнить… экскурсия проходит без остановок. Это так?', 'So let me just check … the tour is non-stop. Is that right?', 15)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_sentences c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261216 - 2'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;


-- Модуль «20261216 - 3» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000000003'::uuid,
    s.student_id,
    '20261216 - 3',
    'Упр. «Выберите правильный вариант (a–c)» 1–8',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения «Choose the correct options (a-c)» (1-8):
-- одна карточка — одно предложение с правильным вариантом.
WITH loaded_sentences (card_id, term_source, term_target, position) AS (
    VALUES
        ('e9555555-1111-4111-8111-000000000001'::uuid, 'Не могли бы вы просто повторить последнюю часть ещё раз, пожалуйста?', 'Could you just say that last bit again please?', 0),
        ('e9555555-1111-4111-8111-000000000002'::uuid, 'Итак, я правильно понял?', 'So, have I got this right?', 1),
        ('e9555555-1111-4111-8111-000000000003'::uuid, 'Не могли бы вы просто ещё раз перечислить эти варианты, пожалуйста?', 'Could you just go through those options again please?', 2),
        ('e9555555-1111-4111-8111-000000000004'::uuid, 'Можете просто повторить ту часть, где говорится о ценах?', 'Can you just repeat the bit about the prices?', 3),
        ('e9555555-1111-4111-8111-000000000005'::uuid, 'Если я правильно понял, ты хочешь сказать, что мы слишком опоздали.', 'If I''ve understood correctly, what you''re saying is we''re too late.', 4),
        ('e9555555-1111-4111-8111-000000000006'::uuid, 'Итак, ты имеешь в виду, что билеты нам нужно купить вон там.', 'So what you mean is we have to buy our tickets over there.', 5),
        ('e9555555-1111-4111-8111-000000000007'::uuid, 'Позвольте просто уточнить, что я понял.', 'So let me just check that I''ve understood.', 6),
        ('e9555555-1111-4111-8111-000000000008'::uuid, 'Итак, ты хочешь сказать, что экскурсия полностью забронирована.', 'So you''re saying that the tour is fully booked.', 7)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_sentences c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261216 - 3'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;



-- Модуль «20261216 - 4» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000000004'::uuid,
    s.student_id,
    '20261216 - 4',
    'How to ... ask for and confirm information (упр. 2A, 6.05; pronunciation, 6.06)',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения: упр. 2A (1-6) и упр. 3 «fast speech: just» (правильные варианты b).
WITH loaded_sentences (card_id, term_source, term_target, position) AS (
    VALUES
        ('e9666666-1111-4111-8111-000000000001'::uuid, 'Я не расслышал, что вы сказали о дополнительных платежах.', 'I didn''t catch what you said about the additional charges.', 0),
        ('e9666666-1111-4111-8111-000000000002'::uuid, 'Другими словами, заранее бронировать дешевле.', 'In other words, it''s cheaper to book in advance.', 1),
        ('e9666666-1111-4111-8111-000000000003'::uuid, 'Позвольте просто уточнить, что я понял.', 'So let me just check that I''ve understood.', 2),
        ('e9666666-1111-4111-8111-000000000004'::uuid, 'Не могли бы вы просто ещё раз перечислить эти варианты, пожалуйста?', 'Could you just go through those options again, please?', 3),
        ('e9666666-1111-4111-8111-000000000005'::uuid, 'Можете просто повторить последнюю часть ещё раз?', 'Can you just say that last bit again?', 4),
        ('e9666666-1111-4111-8111-000000000006'::uuid, 'Итак, ты имеешь в виду, что билетов не осталось.', 'So what you mean is there aren''t any tickets left.', 5),
        ('e9666666-1111-4111-8111-000000000007'::uuid, 'Можно мне просто кое-что у вас уточнить?', 'Can I just check something with you?', 6),
        ('e9666666-1111-4111-8111-000000000008'::uuid, 'Позвольте мне просто задать вам вопрос …', 'Let me just ask you a question …', 7),
        ('e9666666-1111-4111-8111-000000000009'::uuid, 'Не могли бы вы просто повторить последнюю часть ещё раз, пожалуйста?', 'Could you just say the last bit again, please?', 8),
        ('e9666666-1111-4111-8111-000000000010'::uuid, 'Итак, позвольте просто уточнить, правильно ли я всё понял.', 'So let me just check I''ve got this right.', 9),
        ('e9666666-1111-4111-8111-000000000011'::uuid, 'Можно мне просто спросить вас, во сколько отправляется поезд?', 'Can I just ask you what time the train leaves?', 10)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_sentences c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261216 - 4'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;



-- Модуль «20261216 - 5» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000000005'::uuid,
    s.student_id,
    '20261216 - 5',
    'Аудиоскрипт 6.05',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения аудиоскрипта 6.05 (A = сотрудник, B = посетитель):
-- одна карточка — одна реплика.
WITH loaded_audio (card_id, term_source, term_target, position) AS (
    VALUES
        ('e9777777-1111-4111-8111-000000000001'::uuid, 'Здравствуйте, могу я вам помочь?', 'Hi, can I help you?', 0),
        ('e9777777-1111-4111-8111-000000000002'::uuid, 'Можете дать мне информацию об экскурсионном автобусе, пожалуйста?', 'Can you give me some information about the sightseeing bus, please?', 1),
        ('e9777777-1111-4111-8111-000000000003'::uuid, 'Конечно. Есть три вида билетов. Вы можете купить билет на весь день, билет «не в часы пик» или проездной на выходные.', 'Sure. There are three types of ticket. You can get an all-day ticket, an off-peak ticket or a weekend pass.', 2),
        ('e9777777-1111-4111-8111-000000000004'::uuid, 'Извините, не могли бы вы ещё раз перечислить эти варианты, пожалуйста?', 'Sorry, could you go through those options again, please?', 3),
        ('e9777777-1111-4111-8111-000000000005'::uuid, 'Конечно. Вы можете купить билет на весь день, билет «не в часы пик» или проездной на выходные. С проездным на выходные вы получаете безлимитные поездки с утра субботы до вечера воскресенья.', 'Sure. You can buy an all-day ticket, an off-peak ticket or a weekend pass. With the weekend pass you get unlimited travel from Saturday morning until Sunday evening.', 4),
        ('e9777777-1111-4111-8111-000000000006'::uuid, 'Отлично! Мне нужно покупать билеты заранее?', 'Great! Do I have to buy the tickets in advance?', 5),
        ('e9777777-1111-4111-8111-000000000007'::uuid, 'Нет, но будет дешевле, если вы купите их онлайн. Если вы покупаете их в автобусе, взимается дополнительная плата 2 евро за билет.', 'No, but it''s cheaper if you buy them online. If you buy them on the bus, there''s an additional charge of €2 per ticket.', 6),
        ('e9777777-1111-4111-8111-000000000008'::uuid, 'Итак, позвольте просто уточнить… я правильно понял… покупать билеты онлайн дешевле.', 'So, let me just check … I''ve got this right … it''s cheaper to buy tickets online.', 7),
        ('e9777777-1111-4111-8111-000000000009'::uuid, 'Верно.', 'That''s right.', 8),
        ('e9777777-1111-4111-8111-000000000010'::uuid, 'И можно мне просто спросить, откуда отправляются автобусы?', 'And can I just ask where the buses leave from?', 9),
        ('e9777777-1111-4111-8111-000000000011'::uuid, 'Они отправляются от автобусных остановок H или K на Виктория-стрит.', 'They leave from bus stop H or K on Victoria Street.', 10),
        ('e9777777-1111-4111-8111-000000000012'::uuid, 'Извините, можете просто повторить последнюю часть ещё раз? Я не расслышал название улицы.', 'Sorry, can you just say that last bit again? I didn''t catch the name of the street.', 11),
        ('e9777777-1111-4111-8111-000000000013'::uuid, 'Виктория-стрит.', 'Victoria Street.', 12),
        ('e9777777-1111-4111-8111-000000000014'::uuid, 'Спасибо.', 'Thank you.', 13)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_audio c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261216 - 5'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;

-- Модуль «20261216 - Audioscript 1» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000000006'::uuid,
    s.student_id,
    '20261216 - Audioscript 1',
    'Аудиоскрипт: Шэньчжэнь — «Город чудес»',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения аудиоскрипта (часть 1): одна карточка — одно предложение.
WITH loaded_audio (card_id, term_source, term_target, position) AS (
    VALUES
        ('e9888888-1111-4111-8111-000000000001'::uuid, 'Шэньчжэнь — «Город чудес» Китая.', 'Shenzhen, China''s ''Miracle City''.', 0),
        ('e9888888-1111-4111-8111-000000000002'::uuid, 'Весь этот регион раньше был фермерскими угодьями и рыбацкими деревнями, где жили всего 30 000 человек.', 'This entire region used to be farmland and fishing villages, home to just 30,000 people.', 1),
        ('e9888888-1111-4111-8111-000000000003'::uuid, 'Но всего за четыре десятилетия он превратился в многолюдный мегаполис с населением более 12 миллионов человек и эпицентр китайской технологической революции.', 'But in just four decades, it''s become a teeming metropolis of over 12 million and the epicentre of China''s tech revolution.', 2),
        ('e9888888-1111-4111-8111-000000000004'::uuid, 'Говорят, если вы хотите увидеть будущее человечества, вам стоит приехать сюда.', 'They say if you want to see the future of the human race, you want to come here.', 3),
        ('e9888888-1111-4111-8111-000000000005'::uuid, 'Но что привлекает людей в этот необыкновенный город?', 'But what draws people to this extraordinary city?', 4),
        ('e9888888-1111-4111-8111-000000000006'::uuid, 'Здравствуйте.', 'Hello.', 5),
        ('e9888888-1111-4111-8111-000000000007'::uuid, 'Среди населения Шэньчжэня всё больше экспатов — технологических предпринимателей, которые могли бы работать в любой точке мира, но выбирают этот город.', 'Among Shenzhen''s population are a growing number of expats – tech entrepreneurs who could work anywhere in the world, and they''re choosing this city.', 6),
        ('e9888888-1111-4111-8111-000000000008'::uuid, 'Здравствуйте. Привет, э-э, Реджи.', 'Hello. Hi, er, Reggie.', 7),
        ('e9888888-1111-4111-8111-000000000009'::uuid, 'Привет, как дела?', 'Hey, how''s it going?', 8),
        ('e9888888-1111-4111-8111-000000000010'::uuid, 'Добро пожаловать в HAX.', 'Welcome to HAX.', 9)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_audio c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261216 - Audioscript 1'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;



-- Модуль «20261216 - Audioscript 2» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000000007'::uuid,
    s.student_id,
    '20261216 - Audioscript 2',
    'Аудиоскрипт: Шэньчжэнь — «Город чудес»',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения аудиоскрипта (часть 2): одна карточка — одно предложение.
WITH loaded_audio (card_id, term_source, term_target, position) AS (
    VALUES
        ('e9999999-1111-4111-8111-000000000001'::uuid, 'Дункан?', 'Duncan?', 0),
        ('e9999999-1111-4111-8111-000000000002'::uuid, 'Приятно познакомиться.', 'Nice to meet you.', 1),
        ('e9999999-1111-4111-8111-000000000003'::uuid, 'Дункан — британец, который по сути руководит собственной версией «Драконьей пещеры».', 'Duncan is a Brit who essentially runs his own Dragons'' Den.', 2),
        ('e9999999-1111-4111-8111-000000000004'::uuid, 'Чем именно Китай отличается от такой страны, как Великобритания?', 'What is it about China specifically over somewhere like the UK?', 3),
        ('e9999999-1111-4111-8111-000000000005'::uuid, 'Понятно.', 'Right.', 4),
        ('e9999999-1111-4111-8111-000000000006'::uuid, 'Что удерживает вас здесь?', 'What''s keeping you here?', 5),
        ('e9999999-1111-4111-8111-000000000007'::uuid, 'Просто… скорость перемен здесь.', 'It''s just, like, the speed of change here.', 6),
        ('e9999999-1111-4111-8111-000000000008'::uuid, 'Это… Это действительно затягивает, знаете, потому что я довольно часто возвращаюсь в Великобританию и вижу, что там на самом деле почти ничего не изменилось.', 'It''s ... It''s actually addictive, like, you realise, ''cause I go back to the UK fairly often, how things really haven''t changed that much.', 7),
        ('e9999999-1111-4111-8111-000000000009'::uuid, 'А здесь моргнёшь — и всё уже совсем другое.', 'Whereas here, you blink and everything''s completely different.', 8),
        ('e9999999-1111-4111-8111-000000000010'::uuid, 'Новаторы со всего мира приезжают сюда со своими идеями.', 'Innovators from all over come here with their ideas.', 9)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_audio c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261216 - Audioscript 2'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;



-- Модуль «20261216 - Audioscript 3» создаётся, только если студент dubinskiyav существует.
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
    'e9222222-1111-4111-8111-000000000008'::uuid,
    s.student_id,
    '20261216 - Audioscript 3',
    'Аудиоскрипт: Шэньчжэнь — «Город чудес»',
    false,
    'ru',
    'en'
  FROM student s
 WHERE s.student_login = 'dubinskiyav'
ON CONFLICT (module_student_id, module_title) DO NOTHING;

-- Карточки-предложения аудиоскрипта (часть 3): одна карточка — одно предложение.
WITH loaded_audio (card_id, term_source, term_target, position) AS (
    VALUES
        ('eaaaaaaa-1111-4111-8111-000000000001'::uuid, 'Эта команда создала очки, которые могут «говорить» вам в уши.', 'This team have created glasses that can talk to your ears.', 0),
        ('eaaaaaaa-1111-4111-8111-000000000002'::uuid, 'Коснитесь их — и они начинают рассказывать вам разное: от того, что у вас в ежедневнике, до прогноза погоды.', 'Tap ''em and they start telling you things – from what''s in your diary to the weather.', 1),
        ('eaaaaaaa-1111-4111-8111-000000000003'::uuid, 'Эта компания делает роботов для парковок.', 'This company is making robots for car parks.', 2),
        ('eaaaaaaa-1111-4111-8111-000000000004'::uuid, 'А эти двое всерьёз увлечены настольным теннисом.', 'And these two are seriously into their ping pong.', 3),
        ('eaaaaaaa-1111-4111-8111-000000000005'::uuid, 'Темп перемен здесь неоспорим.', 'The pace of change here is undeniable.', 4),
        ('eaaaaaaa-1111-4111-8111-000000000006'::uuid, 'Настолько, что у него даже есть собственное название: «Шэньчжэньская скорость».', 'So much so, it even has its own name: ''Shenzhen Speed''.', 5),
        ('eaaaaaaa-1111-4111-8111-000000000007'::uuid, 'Этот монумент… На этом монументе, э-э, указаны годы, которые явно связаны с разными важными для этого района событиями, и 78-й, 79-й — это примерно то время, когда здесь, в Шэньчжэне, действительно начались перемены, а 82-й — год перед тем, как я родился.', 'This monument ... You''ve got these years, er, on this monument which reference different years of importance clearly to the area, and ''78, ''79 is around about the time when things really started to change here in Shenzhen, and, erm, ''82 is the year before I was born.', 6),
        ('eaaaaaaa-1111-4111-8111-000000000008'::uuid, 'Так что, знаете, это практически вся моя жизнь.', 'So, you know, this is pretty much my lifetime.', 7),
        ('eaaaaaaa-1111-4111-8111-000000000009'::uuid, 'Если сравнить перемены в районе, где я вырос, и здесь… Я имею в виду, за мою жизнь у нас проложили несколько хороших новых дорог, э-э, построили торговый центр.', 'When you compare the changes in the area that I was raised in versus here ... I mean, in my lifetime, we''ve had some nice new roads laid, er, there''s a shopping centre that''s gone up.', 8),
        ('eaaaaaaa-1111-4111-8111-000000000010'::uuid, 'Это невероятно.', 'It''s unbelievable.', 9)
)
INSERT INTO card (card_id, card_module_id, card_term_source, card_term_target, card_position)
SELECT c.card_id, m.module_id, c.term_source, c.term_target, c.position
  FROM loaded_audio c
  JOIN module m
    ON m.module_student_id = (SELECT student_id FROM student WHERE student_login = 'dubinskiyav')
   AND m.module_title = '20261216 - Audioscript 3'
-- ON CONFLICT без цели: гасит и совпадение по (модуль, позиция), и повторное
-- использование уже существующего card_id (например, после ручной
-- перестановки карточек в интерфейсе).
ON CONFLICT DO NOTHING;

