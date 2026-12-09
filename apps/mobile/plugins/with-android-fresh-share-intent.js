const { withMainActivity } = require("expo/config-plugins");
const { mergeContents } = require("@expo/config-plugins/build/utils/generateCode");

const imports = `import android.content.Intent
import expo.modules.sharing.SharingSingleton`;

const dropBeforeCreate = "    dropReplayedShareIntent(savedInstanceState)";

const freshShareMembers = `  private val shareUnreadState = "run.openbot.mobile.SHARE_UNREAD"
  private var launchShareReplaced = false

  override fun onNewIntent(intent: Intent) {
    if (isShareIntent(intent)) launchShareReplaced = true
    super.onNewIntent(intent)
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    outState.putBoolean(shareUnreadState, !launchShareReplaced && SharingSingleton.intent != null)
  }

  private fun isShareIntent(intent: Intent): Boolean =
    intent.action == Intent.ACTION_SEND || intent.action == Intent.ACTION_SEND_MULTIPLE

  private fun dropReplayedShareIntent(savedInstanceState: Bundle?) {
    val launch = intent ?: return
    if (!isShareIntent(launch)) return
    val alreadyRead =
      if (savedInstanceState != null) !savedInstanceState.getBoolean(shareUnreadState, false)
      else (launch.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
    if (alreadyRead) setIntent(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER))
  }`;

/** @param {string} src @param {string} newSrc @param {string} tag @param {RegExp} anchor @param {number} offset */
function merge(src, newSrc, tag, anchor, offset) {
  return mergeContents({ src, newSrc, tag, anchor, offset, comment: "//" }).contents;
}

/** @param {string} contents */
function addFreshShareIntent(contents) {
  let next = merge(contents, imports, "openbot-fresh-share-imports", /^import android\.os\.Bundle\s*$/, 1);
  next = merge(next, dropBeforeCreate, "openbot-fresh-share-create", /^\s*super\.onCreate\(/, 0);
  return merge(
    next,
    freshShareMembers,
    "openbot-fresh-share-members",
    /^class MainActivity\s*:\s*ReactActivity\(\)/,
    1,
  );
}

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) =>
  withMainActivity(config, (mod) => {
    if (mod.modResults.language !== "kt") {
      throw new Error("The fresh share intent plugin requires a Kotlin MainActivity.");
    }
    mod.modResults.contents = addFreshShareIntent(mod.modResults.contents);
    return mod;
  });
