const { withMainActivity } = require("expo/config-plugins");
const { mergeContents } = require("@expo/config-plugins/build/utils/generateCode");

const imports = `import android.util.DisplayMetrics
import android.view.View
import com.facebook.react.uimanager.DisplayMetricsHolder`;

const windowMetricsMembers = `  override fun setContentView(view: View?) {
    super.setContentView(view)
    bindWindowDisplayMetrics()
    window.decorView.viewTreeObserver.addOnPreDrawListener {
      if (DisplayMetricsHolder.getScreenDisplayMetrics().densityDpi != resources.displayMetrics.densityDpi) {
        bindWindowDisplayMetrics()
      }
      true
    }
  }

  private fun bindWindowDisplayMetrics() {
    DisplayMetricsHolder.initDisplayMetrics(this)
    val windowMetrics = resources.displayMetrics
    DisplayMetricsHolder.setScreenDisplayMetrics(
      DisplayMetrics().apply {
        setTo(DisplayMetricsHolder.getScreenDisplayMetrics())
        density = windowMetrics.density
        densityDpi = windowMetrics.densityDpi
      },
    )
  }`;

const rebindAfterConfigurationChange = "    bindWindowDisplayMetrics()";

/** @param {string} src @param {string} newSrc @param {string} tag @param {RegExp} anchor @param {number} offset */
function merge(src, newSrc, tag, anchor, offset) {
  return mergeContents({ src, newSrc, tag, anchor, offset, comment: "//" }).contents;
}

/** @param {string} contents */
function addWindowDisplayMetrics(contents) {
  let next = merge(contents, imports, "openbot-window-metrics-imports", /^import android\.os\.Bundle\s*$/, 1);
  next = merge(
    next,
    windowMetricsMembers,
    "openbot-window-metrics-members",
    /^class MainActivity\s*:\s*ReactActivity\(\)/,
    1,
  );
  return merge(
    next,
    rebindAfterConfigurationChange,
    "openbot-window-metrics-configuration",
    /^\s*super\.onConfigurationChanged\(newConfig\)\s*$/,
    1,
  );
}

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) =>
  withMainActivity(config, (mod) => {
    if (mod.modResults.language !== "kt") {
      throw new Error("The window display metrics plugin requires a Kotlin MainActivity.");
    }
    mod.modResults.contents = addWindowDisplayMetrics(mod.modResults.contents);
    return mod;
  });
