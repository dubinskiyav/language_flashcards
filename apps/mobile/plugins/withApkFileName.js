// Expo config plugin: задаёт имя выходного release-APK
// (по умолчанию Gradle выдаёт app-release.apk).
//
// Подключение: app.json → expo.plugins → "./plugins/withApkFileName".
const { withAppBuildGradle } = require('@expo/config-plugins');

const APK_NAME = 'language-flashcards.apk';
const MARKER = 'plugins/withApkFileName.js';

const SNIPPET = `
// Имя выходного release-APK — см. ${MARKER}
androidComponents {
    onVariants(selector().all()) { variant ->
        if (variant.buildType != 'release') return
        variant.outputs.forEach { output ->
            output.outputFileName.set('${APK_NAME}')
        }
    }
}
`;

module.exports = function withApkFileName(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      return cfg;
    }
    if (cfg.modResults.contents.includes(MARKER)) {
      return cfg;
    }
    cfg.modResults.contents = `${cfg.modResults.contents.trimEnd()}\n${SNIPPET}`;
    return cfg;
  });
};
