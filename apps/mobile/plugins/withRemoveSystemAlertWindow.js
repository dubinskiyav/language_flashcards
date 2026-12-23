// Expo config plugin: убирает разрешение SYSTEM_ALERT_WINDOW («поверх других
// приложений») из android/app/src/main/AndroidManifest.xml при `expo prebuild`.
//
// Разрешение приходит из шаблона Expo, приложением не используется, а на
// модерации RuStore лишние разрешения вызывают вопросы. Правка манифеста
// руками не переживает `expo prebuild`, поэтому она оформлена плагином.
//
// Подключение: app.json → expo.plugins → "./plugins/withRemoveSystemAlertWindow".
const { withAndroidManifest } = require('@expo/config-plugins');

const PERMISSION = 'android.permission.SYSTEM_ALERT_WINDOW';

module.exports = function withRemoveSystemAlertWindow(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const permissions = manifest['uses-permission'];
    if (!Array.isArray(permissions)) {
      return cfg;
    }

    manifest['uses-permission'] = permissions.filter(
      (permission) => permission?.$?.['android:name'] !== PERMISSION,
    );

    return cfg;
  });
};
