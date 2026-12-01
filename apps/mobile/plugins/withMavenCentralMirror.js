// Expo config plugin: при `expo prebuild` заменяет mavenCentral() на официальное
// зеркало Maven Central от Google в android/build.gradle.
//
// Причина: repo.maven.apache.org отдаёт react-android-<version>-release.aar (163 МБ)
// со скоростью ~2 КБ/с, из-за чего сборка падает с "Read timed out".
// Зеркало отдаёт тот же артефакт со скоростью ~10 МБ/с, содержимое идентично.
//
// Подключение: app.json → expo.plugins → "./plugins/withMavenCentralMirror".
const { withProjectBuildGradle } = require('@expo/config-plugins');

const MIRROR_URL = 'https://maven-central.storage-download.googleapis.com/maven2/';

module.exports = function withMavenCentralMirror(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      return cfg;
    }

    const contents = cfg.modResults.contents;
    if (!contents.includes('mavenCentral()')) {
      // Уже заменено ранее (или шаблон изменился) — ничего не трогаем.
      return cfg;
    }

    cfg.modResults.contents = contents.replace(
      /mavenCentral\(\)/g,
      `// Зеркало Maven Central — см. plugins/withMavenCentralMirror.js\n    maven { url '${MIRROR_URL}' }`,
    );

    return cfg;
  });
};
