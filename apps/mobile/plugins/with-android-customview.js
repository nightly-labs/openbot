const { withAppBuildGradle } = require("expo/config-plugins");

const CUSTOMVIEW_DEPENDENCY = 'implementation("androidx.customview:customview:1.2.0")';

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) =>
  withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes(CUSTOMVIEW_DEPENDENCY)) {
      mod.modResults.contents += `\ndependencies {\n    ${CUSTOMVIEW_DEPENDENCY}\n}\n`;
    }
    return mod;
  });
