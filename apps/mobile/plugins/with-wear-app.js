const { withSettingsGradle } = require("expo/config-plugins");
const { mergeContents } = require("@expo/config-plugins/build/utils/generateCode");

const WEAR_MODULE = ["include ':wear'", "project(':wear').projectDir = new File(rootDir, '../wear')"].join("\n");

/** @param {string} contents */
function includeWearModule(contents) {
  return mergeContents({
    src: contents,
    newSrc: WEAR_MODULE,
    tag: "openbot-wear-app",
    anchor: /^include ':app'\s*$/m,
    offset: 1,
    comment: "//",
  }).contents;
}

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) =>
  withSettingsGradle(config, (mod) => {
    if (mod.modResults.language !== "groovy") {
      throw new Error("The Wear OS plugin requires a Groovy settings.gradle.");
    }
    mod.modResults.contents = includeWearModule(mod.modResults.contents);
    return mod;
  });
