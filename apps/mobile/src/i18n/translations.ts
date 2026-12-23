/**
 * Каталог строк интерфейса мобильного приложения. `ru` — язык по умолчанию,
 * `en` — второй вариант. Ключи плоские: `область.смысл`, параметры — `{name}`.
 *
 * Мобильный каталог самостоятелен (у веб-версии свой): часть ключей совпадает,
 * но наборы строк различаются. Новый язык — ещё один объект в `TRANSLATIONS`
 * и строка в `UI_LOCALES`; экраны трогать не нужно.
 */

export type UiLocale = 'ru' | 'en';

export const UI_LOCALES: readonly { code: UiLocale; label: string }[] = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
];

const ru = {
  'common.loading': 'Загрузка…',
  'common.cancel': 'Отмена',
  'common.delete': 'Удалить',
  'common.close': 'Закрыть',
  'common.error': 'Ошибка',

  'cards.one': '{count} карточка',
  'cards.few': '{count} карточки',
  'cards.many': '{count} карточек',
  'cards.other': '{count} карточек',

  'nav.modules': 'Модули',
  'nav.help': 'Помощь',
  'nav.settings': 'Настройки',
  'nav.login': 'Войти',
  'nav.logout': 'Выйти',

  'notFound.title': 'Не найдено',
  'notFound.text': 'Такой страницы нет.',
  'notFound.home': 'На главный экран',

  'login.title': 'Вход',
  'login.login': 'Логин или email',
  'login.password': 'Пароль',
  'login.error': 'Не удалось войти',
  'login.submit': 'Войти',
  'login.noAccount': 'Нет аккаунта?',
  'login.registerLink': 'Зарегистрироваться',
  'password.show': 'Показать пароль',
  'password.hide': 'Скрыть пароль',

  'register.title': 'Регистрация',
  'register.login': 'Логин',
  'register.loginHint': 'От 3 до 64 символов: латиница, цифры, _ . -',
  'register.email': 'Email',
  'register.emailPlaceholder': 'student@example.com',
  'register.emailHint': 'Уникальный, другим студентам не показывается',
  'register.emailInvalid': 'Введите корректный email',
  'register.password': 'Пароль',
  'register.passwordHint': 'Не короче 8 символов',
  'register.nickname': 'Ник (необязательно)',
  'register.nicknamePlaceholder': 'Например, Иван',
  'register.sourceLanguage': 'Язык изучения',
  'register.targetLanguage': 'Язык перевода',
  'register.pairHint': 'Пара по умолчанию для новых модулей. Можно изменить позже в профиле.',
  'register.submit': 'Создать аккаунт',
  'register.submitting': 'Создаём…',
  'register.error': 'Не удалось зарегистрироваться',
  'register.haveAccount': 'Уже есть аккаунт?',
  'register.loginLink': 'Войти',

  'auth.guestTitle': 'Вы не вошли',

  'modules.localReadError': 'Не удалось прочитать локальную базу',
  'modules.refreshError': 'Не удалось обновить список модулей',
  'modules.emptyTitle': 'Модулей пока нет',
  'modules.guestText': 'Войдите, чтобы загрузить модули с сервера.',
  'modules.pullToRefresh': 'Потяните список вниз, чтобы обновить его с сервера.',
  'modules.filterPlaceholder': 'фильтр',
  'modules.notFound': 'Ничего не найдено',

  'study.title': 'Изучение',
  'study.loading': 'Загружаем карточки…',
  'study.moduleNotFound': 'Модуль не найден',
  'study.loadCardsError': 'Не удалось загрузить карточки',
  'study.saveAnswerError': 'Не удалось сохранить ответ',
  'study.resetErrorDetail': 'Не удалось очистить прогресс. Попробуйте ещё раз.',
  'study.refreshCardsError': 'Не удалось перечитать карточки',
  'study.refreshing': 'Перечитываем карточки…',
  'study.cardsRefreshed': 'Карточки пересчитаны с сервера',
  'study.guestText': 'Войдите, чтобы учить карточки.',
  'study.openError': 'Не удалось открыть модуль',
  'study.emptyTitle': 'В модуле пока нет карточек',
  'study.emptyText': 'Карточек в модуле нет. Добавьте их на сайте — и они появятся здесь.',
  'study.download': 'Скачать с сервера',
  'study.badgeLearned': 'ВЫУЧЕНА',
  'study.badgeUnlearned': 'НЕ ВЫУЧЕНА',
  'study.badgeDelete': 'УДАЛИТЬ',
  'study.deleteCardError': 'Не удалось удалить карточку',
  'study.cardDeleted': 'Карточка удалена',
  'study.unlearned': 'Не изучено',
  'study.remaining': 'Осталось',
  'study.learned': 'Изучено',
  'study.unlearnedAria': 'Не изучено, отметить карточку как невыученную',
  'study.learnedAria': 'Изучено, отметить карточку как выученную',
  'study.reset': 'Начать заново',
  'study.refreshFromServer': 'Перечитать с сервера',
  'study.sendProgress': 'Отправить прогресс',
  'study.progressSending': 'Отправляем прогресс на сервер…',
  'study.progressSent': 'Прогресс отправлен на сервер',
  'study.progressSendError': 'Не удалось отправить прогресс',
  'study.showBackFirst': 'Обратная сторона',
  'study.showBackFirstHint':
    'Показывать обратную сторону первой: карточка начинается со стороны перевода',
  'study.imageAlt': 'Изображение карточки',
  'study.writing': 'Письмо',
  'study.writingHint':
    'Показывать под карточкой поле ввода: если введённый перевод совпал с обратной стороной, карточка переворачивается',
  'study.writingPlaceholder': 'Введите перевод…',
  'study.writingAria': 'Поле ввода перевода',

  'trophy.title': 'Модуль пройден!',
  'trophy.summary': 'Изучено {learned} из {total}.',
  'trophy.send': 'Отправить',
  'trophy.progressSending': 'Отправляем прогресс на сервер…',
  'trophy.progressSent': 'Прогресс отправлен на сервер',
  'trophy.progressSendError': 'Не удалось отправить прогресс',
  'trophy.sendUnavailable': 'В этом модуле прогресс хранится только на устройстве.',
  'trophy.toModules': 'К списку модулей',
  'trophy.repeat': 'Повторить',

  'speech.listen': 'Прослушать',
  'speech.stop': 'Остановить озвучку',
  'speech.error': 'Не удалось озвучить',

  'profile.title': 'Профиль',
  'profile.guestText': 'Вход нужен, чтобы загружать модули с сервера.',
  'profile.register': 'Зарегистрироваться',
  'profile.offlineTitle': 'Профиль загрузится позже',
  'profile.offlineText':
    'Связи с сервером сейчас нет. Данные профиля появятся, как только она восстановится.',
  'profile.loginLabel': 'Логин: {login}',
  'profile.emailNotVerifiedMobile':
    'Email не подтверждён — подтвердите его в веб-версии (профиль).',
  'profile.uiLanguage': 'Язык интерфейса',

  'settings.dataSection': 'Данные на устройстве',
  'settings.guestText': 'Войдите, чтобы скачивать модули и карточки с сервера.',
  'settings.downloadHint': 'Скачайте все модули и карточки, чтобы учиться без интернета.',
  'settings.downloadingImages': 'Скачиваем изображения…',
  'settings.downloadingData': 'Скачиваем модули и карточки…',
  'settings.downloadButton': 'Скачать все модули и карточки',
  'settings.imagesLabel': 'Изображения карточек',
  'settings.dataLabel': 'Модули и карточки',
  'settings.withImages': 'С изображениями',
  'settings.withImagesHint':
    'Изображения карточек скачиваются после карточек и хранятся на устройстве.',
  'settings.deleteSection': 'Удаление данных',
  'settings.deleteText':
    'Удаляет модули, карточки и прогресс изучения из памяти приложения. После этого данные можно скачать заново.',
  'settings.deleteButton': 'Удалить данные',
  'settings.deleteHintWithImages': 'Скачанные изображения тоже будут удалены.',
  'settings.deleteHintKeepImages': 'Скачанные изображения останутся на устройстве.',
  'settings.imagesFailed': 'Не удалось скачать изображений: {count}',
  'settings.imagesDownloaded': 'Изображения скачаны: {count}',
  'settings.imagesUpToDate': 'Изображения уже скачаны',
  'settings.downloadError': 'Не удалось скачать данные',
  'settings.downloaded': 'Модули и карточки скачаны',
  'settings.deleteError': 'Не удалось удалить данные',
  'settings.deletedAll': 'Данные и изображения удалены',
  'settings.deleted': 'Данные удалены',
  'settings.deletedImagesFailed': 'Данные удалены, изображения удалить не удалось',
  'settings.downloadConfirmTitle': 'Скачать данные?',
  'settings.downloadConfirmWithImages':
    'На устройство будут скачаны все модули, карточки и изображения карточек.',
  'settings.downloadConfirmWithoutImages': 'На устройство будут скачаны все модули и карточки.',
  'settings.downloadConfirmYes': 'Скачать',
  'settings.deleteConfirmTitle': 'Удалить данные?',
  'settings.deleteConfirmWithImages':
    'Модули, карточки, прогресс изучения и скачанные изображения будут удалены с этого устройства.',
  'settings.deleteConfirmWithoutImages':
    'Модули, карточки и прогресс изучения будут удалены с этого устройства.',
  'settings.languageSection': 'Язык интерфейса',
  'settings.languageHint': 'Названия кнопок и подписи приложения.',
  'settings.studySection': 'Изучение',

  'help.addTitle': 'Добавление модулей и карточек',
  'help.addText': 'Модули и карточки в модулях добавляются в веб-версии:',
  'help.swipeTitle': 'Свайпы при изучении',
  'help.swipeUp': 'Свайп вверх — карточка выучена, больше не появится.',
  'help.swipeDown':
    'Свайп вниз — карточка не выучена, будет появляться, пока не будет выучена.',
  'help.swipeScroll':
    'Если текст не помещается в карточку, свайп вверх и вниз сначала прокручивает его.',
  'help.swipeDelete':
    'Свайп влево — удалить карточку модуля: в своих модулях карточка удаляется на сервере и больше не появится.',
  'help.swipeCounters':
    'Нажатие на счётчик «Не изучено» — то же, что свайп вниз, на «Изучено» — то же, что свайп вверх.',
  'help.speechTitle': 'Озвучка',
  'help.speechIcon':
    'Значок динамика в правом верхнем углу карточки читает видимую сторону голосом устройства — без интернета. Язык берётся из настроек модуля.',
  'help.speechStop':
    'Пока текст звучит, значок подсвечен: нажатие на него останавливает озвучку. Переворот карточки и переход к следующей останавливают чтение сами.',
  'help.speechMissing':
    'Перечёркнутый динамик означает, что в системе нет голоса для этого языка — поставьте его в настройках: Android — «Языки → Синтез речи → Установить голосовые данные», iOS — «Универсальный доступ → Устная речь → Голоса».',
  'help.progressTitle': 'Прогресс',
  'help.progressLocal': 'Прогресс хранится только на этом устройстве и не связан с веб-версией.',
  'help.progressDate':
    'Дата справа в списке модулей — когда вы последний раз отвечали по карточкам модуля (любой ответ, включая «Не изучено»; открытие изучения без ответов дату не ставит): зелёная — выучен полностью, красная — начат.',
  'help.progressReset': 'После «Очистить прогресс» дата пропадает до первого ответа.',
  'help.refreshTitle': 'Обновление списка модулей',
  'help.refreshText': 'Для обновления списка модулей потяните вниз.',
  'help.downloadTitle': 'Закачка и очистка',
  'help.downloadSave':
    '«Настройки → Скачать все модули и карточки» кладёт данные на устройство — дальше можно учиться без интернета. Галочка «С изображениями» качает ещё и картинки карточек.',
  'help.downloadDelete':
    '«Настройки → Удалить данные» стирает модули, карточки и прогресс с устройства (с галочкой — и картинки) и освобождает место. Сервер и веб-версия не меняются: данные можно скачать заново.',

  'error.network': 'Нет соединения с сервером',
  'error.request': 'Ошибка запроса ({status})',
  'error.server': 'Ошибка на сервере. Попробуйте ещё раз чуть позже',

  'language.select': 'Выберите язык',
} as const;

export type TranslationKey = keyof typeof ru;

const en: Record<TranslationKey, string> = {
  'common.loading': 'Loading…',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.close': 'Close',
  'common.error': 'Error',

  'cards.one': '{count} card',
  'cards.few': '{count} cards',
  'cards.many': '{count} cards',
  'cards.other': '{count} cards',

  'nav.modules': 'Modules',
  'nav.help': 'Help',
  'nav.settings': 'Settings',
  'nav.login': 'Log in',
  'nav.logout': 'Log out',

  'notFound.title': 'Not found',
  'notFound.text': 'There is no such page.',
  'notFound.home': 'Go to home screen',

  'login.title': 'Log in',
  'login.login': 'Login or email',
  'login.password': 'Password',
  'login.error': 'Could not log in',
  'login.submit': 'Log in',
  'login.noAccount': 'No account yet?',
  'login.registerLink': 'Sign up',
  'password.show': 'Show password',
  'password.hide': 'Hide password',

  'register.title': 'Sign up',
  'register.login': 'Login',
  'register.loginHint': '3 to 64 characters: letters, digits, _ . -',
  'register.email': 'Email',
  'register.emailPlaceholder': 'student@example.com',
  'register.emailHint': 'Unique, never shown to other students',
  'register.emailInvalid': 'Enter a valid email',
  'register.password': 'Password',
  'register.passwordHint': 'At least 8 characters',
  'register.nickname': 'Nickname (optional)',
  'register.nicknamePlaceholder': 'For example, Ivan',
  'register.sourceLanguage': 'Learning language',
  'register.targetLanguage': 'Translation language',
  'register.pairHint': 'Default pair for new modules. You can change it later in your profile.',
  'register.submit': 'Create account',
  'register.submitting': 'Creating…',
  'register.error': 'Could not sign up',
  'register.haveAccount': 'Already have an account?',
  'register.loginLink': 'Log in',

  'auth.guestTitle': 'You are not logged in',

  'modules.localReadError': 'Could not read the local database',
  'modules.refreshError': 'Could not refresh the module list',
  'modules.emptyTitle': 'No modules yet',
  'modules.guestText': 'Log in to load modules from the server.',
  'modules.pullToRefresh': 'Pull the list down to refresh it from the server.',
  'modules.filterPlaceholder': 'Filter',
  'modules.notFound': 'Nothing found',

  'study.title': 'Study',
  'study.loading': 'Loading cards…',
  'study.moduleNotFound': 'Module not found',
  'study.loadCardsError': 'Could not load cards',
  'study.saveAnswerError': 'Could not save the answer',
  'study.resetErrorDetail': 'Could not reset progress. Please try again.',
  'study.refreshCardsError': 'Could not reload the cards',
  'study.refreshing': 'Reloading the cards…',
  'study.cardsRefreshed': 'Cards reloaded from the server',
  'study.guestText': 'Log in to study the cards.',
  'study.openError': 'Could not open the module',
  'study.emptyTitle': 'The module has no cards yet',
  'study.emptyText':
    'This module has no cards. Add them on the website and they will appear here.',
  'study.download': 'Download from server',
  'study.badgeLearned': 'LEARNED',
  'study.badgeUnlearned': 'NOT LEARNED',
  'study.badgeDelete': 'DELETE',
  'study.deleteCardError': 'Could not delete the card',
  'study.cardDeleted': 'Card deleted',
  'study.unlearned': 'Not learned',
  'study.remaining': 'Remaining',
  'study.learned': 'Learned',
  'study.unlearnedAria': 'Not learned, mark the card as not learned',
  'study.learnedAria': 'Learned, mark the card as learned',
  'study.reset': 'Start over',
  'study.refreshFromServer': 'Reload from server',
  'study.sendProgress': 'Send progress',
  'study.progressSending': 'Sending progress to the server…',
  'study.progressSent': 'Progress sent to the server',
  'study.progressSendError': 'Could not send the progress',
  'study.showBackFirst': 'Reverse side',
  'study.showBackFirstHint':
    'Show the reverse side first: the card starts with the translation side',
  'study.imageAlt': 'Card image',
  'study.writing': 'Writing',
  'study.writingHint':
    'Show an input under the card: when the typed translation matches the reverse side, the card flips',
  'study.writingPlaceholder': 'Type the translation…',
  'study.writingAria': 'Translation input',

  'trophy.title': 'Module complete!',
  'trophy.summary': 'Learned {learned} of {total}.',
  'trophy.send': 'Send',
  'trophy.progressSending': 'Sending progress to the server…',
  'trophy.progressSent': 'Progress sent to the server',
  'trophy.progressSendError': 'Could not send the progress',
  'trophy.sendUnavailable': 'Progress for this module stays on this device only.',
  'trophy.toModules': 'Back to modules',
  'trophy.repeat': 'Repeat',

  'speech.listen': 'Listen',
  'speech.stop': 'Stop speaking',
  'speech.error': 'Could not speak the text',

  'profile.title': 'Profile',
  'profile.guestText': 'Logging in is needed to load modules from the server.',
  'profile.register': 'Sign up',
  'profile.offlineTitle': 'Profile will load later',
  'profile.offlineText':
    'The server is unreachable right now. Your profile details will appear once the connection is back.',
  'profile.loginLabel': 'Login: {login}',
  'profile.emailNotVerifiedMobile':
    'Email is not verified — verify it in the web version (profile).',
  'profile.uiLanguage': 'Interface language',

  'settings.dataSection': 'Data on this device',
  'settings.guestText': 'Log in to download modules and cards from the server.',
  'settings.downloadHint': 'Download all modules and cards to study offline.',
  'settings.downloadingImages': 'Downloading images…',
  'settings.downloadingData': 'Downloading modules and cards…',
  'settings.downloadButton': 'Download all modules and cards',
  'settings.imagesLabel': 'Card images',
  'settings.dataLabel': 'Modules and cards',
  'settings.withImages': 'With images',
  'settings.withImagesHint':
    'Card images are downloaded after the cards and stored on the device.',
  'settings.deleteSection': 'Delete data',
  'settings.deleteText':
    'Deletes modules, cards and study progress from the app storage. You can download the data again afterwards.',
  'settings.deleteButton': 'Delete data',
  'settings.deleteHintWithImages': 'Downloaded images will be deleted too.',
  'settings.deleteHintKeepImages': 'Downloaded images will stay on the device.',
  'settings.imagesFailed': 'Could not download images: {count}',
  'settings.imagesDownloaded': 'Images downloaded: {count}',
  'settings.imagesUpToDate': 'Images are already downloaded',
  'settings.downloadError': 'Could not download the data',
  'settings.downloaded': 'Modules and cards downloaded',
  'settings.deleteError': 'Could not delete the data',
  'settings.deletedAll': 'Data and images deleted',
  'settings.deleted': 'Data deleted',
  'settings.deletedImagesFailed': 'Data deleted, but the images could not be deleted',
  'settings.downloadConfirmTitle': 'Download the data?',
  'settings.downloadConfirmWithImages':
    'All modules, cards and card images will be downloaded to the device.',
  'settings.downloadConfirmWithoutImages': 'All modules and cards will be downloaded to the device.',
  'settings.downloadConfirmYes': 'Download',
  'settings.deleteConfirmTitle': 'Delete the data?',
  'settings.deleteConfirmWithImages':
    'Modules, cards, study progress and downloaded images will be deleted from this device.',
  'settings.deleteConfirmWithoutImages':
    'Modules, cards and study progress will be deleted from this device.',
  'settings.languageSection': 'Interface language',
  'settings.languageHint': 'Button titles and app captions.',
  'settings.studySection': 'Study',

  'help.addTitle': 'Adding modules and cards',
  'help.addText': 'Modules and cards inside them are added in the web version:',
  'help.swipeTitle': 'Swipes while studying',
  'help.swipeUp': 'Swipe up — the card is learned and will not appear again.',
  'help.swipeDown':
    'Swipe down — the card is not learned and will keep appearing until it is learned.',
  'help.swipeScroll':
    'If the text does not fit the card, swiping up and down scrolls it first.',
  'help.swipeDelete':
    'Swipe left deletes a card of the module: in your own modules the card is removed on the server and will not appear again.',
  'help.swipeCounters':
    'Tapping the "Not learned" counter is the same as swiping down, and "Learned" — the same as swiping up.',
  'help.speechTitle': 'Speech',
  'help.speechIcon':
    'The speaker icon in the top-right corner of the card reads the visible side with the device voice — offline. The language comes from the module settings.',
  'help.speechStop':
    'While the text is being read, the icon is highlighted: tapping it stops the speech. Flipping the card and moving to the next one stop the reading automatically.',
  'help.speechMissing':
    'A crossed-out speaker means the system has no voice for this language — install it in the settings: Android — "Languages → Text-to-speech → Install voice data", iOS — "Accessibility → Spoken Content → Voices".',
  'help.progressTitle': 'Progress',
  'help.progressLocal': 'Progress is stored on this device only and is not linked to the web version.',
  'help.progressDate':
    'The date on the right in the module list is when you last answered cards of the module (any answer, including "Not learned"; opening study without answers does not set the date): green — fully learned, red — started.',
  'help.progressReset': 'After "Reset progress" the date disappears until the first answer.',
  'help.refreshTitle': 'Refreshing the module list',
  'help.refreshText': 'To refresh the module list, pull it down.',
  'help.downloadTitle': 'Downloading and clearing',
  'help.downloadSave':
    '"Settings → Download all modules and cards" puts the data on the device — then you can study offline. The "With images" checkbox also downloads card images.',
  'help.downloadDelete':
    '"Settings → Delete data" erases modules, cards and progress from the device (with the checkbox — images too) and frees up space. The server and web version are not changed: the data can be downloaded again.',

  'error.network': 'Cannot reach the server',
  'error.request': 'Request error ({status})',
  'error.server': 'Server error. Please try again a bit later',

  'language.select': 'Choose a language',
};

export const TRANSLATIONS: Record<UiLocale, Record<TranslationKey, string>> = {
  ru,
  en,
};

export function isUiLocale(value: unknown): value is UiLocale {
  return value === 'ru' || value === 'en';
}

/** Правило множественного числа для счётчика карточек. */
export function pluralKey(locale: UiLocale, count: number): TranslationKey {
  if (locale === 'ru') {
    const mod10 = count % 10;
    const mod100 = count % 100;

    if (mod10 === 1 && mod100 !== 11) {
      return 'cards.one';
    }

    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
      return 'cards.few';
    }

    return 'cards.many';
  }

  return count === 1 ? 'cards.one' : 'cards.other';
}