const fs = require("node:fs");
const path = require("node:path");
const { withDangerousMod, withXcodeProject } = require("expo/config-plugins");

const TARGET = "ExpoWidgetsTarget";
const SOURCE = path.join(__dirname, "widget-intents", "OpenBotWidgetIntentButtons.swift");
const FILE = path.basename(SOURCE);

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withWidgetIntentFile = (config) =>
  withDangerousMod(config, [
    "ios",
    (mod) => {
      const directory = path.join(mod.modRequest.platformProjectRoot, TARGET);
      if (!fs.existsSync(directory)) throw new Error(`The widget intents need the ${TARGET} folder of expo-widgets.`);
      fs.copyFileSync(SOURCE, path.join(directory, FILE));
      return mod;
    },
  ]);

function moveToGroup(project, groupKey) {
  const objects = project.hash.project.objects;
  const fileKey = Object.keys(objects.PBXFileReference).find((key) => objects.PBXFileReference[key].path === FILE);
  if (!fileKey) return;
  for (const [key, group] of Object.entries(objects.PBXGroup)) {
    if (!Array.isArray(group.children)) continue;
    const listed = group.children.some((child) => child.value === fileKey);
    if (key !== groupKey && listed) group.children = group.children.filter((child) => child.value !== fileKey);
    if (key === groupKey && !listed) group.children.push({ value: fileKey, comment: FILE });
  }
}

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withWidgetIntentProject = (config) =>
  withXcodeProject(config, (mod) => {
    const project = mod.modResults;
    const targetUuid = project.findTargetKey(TARGET);
    const groupKey = project.findPBXGroupKey({ name: TARGET, path: TARGET });
    if (!targetUuid || !groupKey) throw new Error(`The widget intents need the ${TARGET} target of expo-widgets.`);
    if (!project.hasFile(FILE)) project.addSourceFile(FILE, { target: targetUuid }, groupKey);
    else moveToGroup(project, groupKey);
    return mod;
  });

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) => withWidgetIntentProject(withWidgetIntentFile(config));
