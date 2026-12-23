// Expo config plugin: убирает разрешения READ_EXTERNAL_STORAGE и
// WRITE_EXTERNAL_STORAGE из итогового AndroidManifest.xml при `expo prebuild`.
//
// Разрешения объявляет манифест библиотеки expo-file-system (с
// maxSdkVersion="32"), поэтому просто удалить их из манифеста приложения
// недостаточно — слияние манифестов вернёт их из библиотеки. Нужны записи
// `tools:node="remove"`: они вырезают разрешение уже из объединённого
// манифеста.
//
// Приложением разрешения не используются: изображения карточек лежат в
// песочнице приложения (Paths.document/card-images), общая память устройства не
// читается и не пишется. На модерации RuStore лишние разрешения вызывают
// вопросы, поэтому правка оформлена плагином — она переживает `expo prebuild`.
//
// Подключение: app.json → expo.plugins → "./plugins/withRemoveStoragePermissions".
const { withAndroidManifest } = require('@expo/config-plugins');

const PERMISSIONS = [
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
];

module.exports = function withRemoveStoragePermissions(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const permissions = Array.isArray(manifest['uses-permission'])
      ? manifest['uses-permission']
      : [];

    // Сначала выбрасываем прежние объявления этих разрешений (если шаблон их
    // добавил), затем добавляем `tools:node="remove"`, чтобы манифест-мержер
    // вырезал их и из манифеста expo-file-system.
    manifest['uses-permission'] = permissions
      .filter((permission) => !PERMISSIONS.includes(permission?.$?.['android:name']))
      .concat(
        PERMISSIONS.map((name) => ({
          $: {
            'android:name': name,
            'tools:node': 'remove',
          },
        })),
      );

    return cfg;
  });
};
