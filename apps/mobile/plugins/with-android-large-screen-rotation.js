const { withAndroidManifest, withMainActivity } = require("expo/config-plugins");
const { mergeContents } = require("@expo/config-plugins/build/utils/generateCode");

const imports = `import android.content.pm.ActivityInfo
import android.content.res.Configuration`;

const applyBeforeCreate = "    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT";

const orientationMembers = `  private var screenOrientationRequest = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT

  override fun setRequestedOrientation(orientation: Int) {
    screenOrientationRequest = orientation
    super.setRequestedOrientation(orientationForDisplay())
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    val orientation = orientationForDisplay()
    if (requestedOrientation != orientation) super.setRequestedOrientation(orientation)
  }

  private fun orientationForDisplay(): Int =
    if (screenOrientationRequest == ActivityInfo.SCREEN_ORIENTATION_PORTRAIT && displaySmallestWidthDp() >= 600)
      ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    else screenOrientationRequest

  private fun displaySmallestWidthDp(): Float {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      return resources.configuration.smallestScreenWidthDp.toFloat()
    }
    val bounds = windowManager.maximumWindowMetrics.bounds
    return minOf(bounds.width(), bounds.height()) / resources.displayMetrics.density
  }`;

/** @param {string} src @param {string} newSrc @param {string} tag @param {RegExp} anchor @param {number} offset */
function merge(src, newSrc, tag, anchor, offset) {
  return mergeContents({ src, newSrc, tag, anchor, offset, comment: "//" }).contents;
}

/** @param {string} contents */
function addRotationPolicy(contents) {
  let next = merge(contents, imports, "openbot-rotation-imports", /^import android\.os\.Bundle\s*$/, 1);
  next = merge(next, applyBeforeCreate, "openbot-rotation-create", /^\s*super\.onCreate\(/, 0);
  return merge(next, orientationMembers, "openbot-rotation-members", /^class MainActivity\s*:\s*ReactActivity\(\)/, 1);
}

/** @param {import('expo/config-plugins').AndroidManifest} manifest */
function unlockManifestOrientation(manifest) {
  const main = manifest.manifest.application?.[0]?.activity?.find(
    (activity) => activity.$["android:name"] === ".MainActivity",
  );
  if (!main) throw new Error("with-android-large-screen-rotation: MainActivity not found");
  delete main.$["android:screenOrientation"];
  return manifest;
}

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) => {
  const withActivity = withMainActivity(config, (mod) => {
    if (mod.modResults.language !== "kt") {
      throw new Error("The large-screen rotation plugin requires a Kotlin MainActivity.");
    }
    mod.modResults.contents = addRotationPolicy(mod.modResults.contents);
    return mod;
  });
  return withAndroidManifest(withActivity, (mod) => {
    mod.modResults = unlockManifestOrientation(mod.modResults);
    return mod;
  });
};
