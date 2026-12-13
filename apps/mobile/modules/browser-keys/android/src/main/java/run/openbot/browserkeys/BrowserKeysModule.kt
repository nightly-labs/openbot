package run.openbot.browserkeys

import android.content.Context
import android.view.KeyCharacterMap
import android.view.KeyEvent
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

private val NAMED_KEYS = mapOf(
  KeyEvent.KEYCODE_DEL to "Backspace",
  KeyEvent.KEYCODE_FORWARD_DEL to "Delete",
  KeyEvent.KEYCODE_ENTER to "Enter",
  KeyEvent.KEYCODE_NUMPAD_ENTER to "Enter",
  KeyEvent.KEYCODE_TAB to "Tab",
  KeyEvent.KEYCODE_ESCAPE to "Escape",
  KeyEvent.KEYCODE_DPAD_LEFT to "ArrowLeft",
  KeyEvent.KEYCODE_DPAD_RIGHT to "ArrowRight",
  KeyEvent.KEYCODE_DPAD_UP to "ArrowUp",
  KeyEvent.KEYCODE_DPAD_DOWN to "ArrowDown",
  KeyEvent.KEYCODE_MOVE_HOME to "Home",
  KeyEvent.KEYCODE_MOVE_END to "End",
  KeyEvent.KEYCODE_PAGE_UP to "PageUp",
  KeyEvent.KEYCODE_PAGE_DOWN to "PageDown",
)

class BrowserKeysView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onKey by EventDispatcher()

  var capturesKeys = false
    set(value) {
      field = value
      isFocusable = value
      isFocusableInTouchMode = value
      if (!value && hasFocus()) clearFocus()
    }

  fun capture() {
    if (capturesKeys && isAttachedToWindow && !hasFocus()) requestFocus()
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
    val payload = if (capturesKeys) payload(keyCode, event) else null
    if (payload == null) return super.onKeyDown(keyCode, event)
    onKey(payload)
    return true
  }

  override fun onKeyUp(keyCode: Int, event: KeyEvent): Boolean {
    if (capturesKeys && payload(keyCode, event) != null) return true
    return super.onKeyUp(keyCode, event)
  }

  private fun payload(keyCode: Int, event: KeyEvent): Map<String, Any>? {
    if ((event.flags and KeyEvent.FLAG_SOFT_KEYBOARD) != 0) return null
    val modifiers = modifierBits(event)
    NAMED_KEYS[keyCode]?.let { return mapOf("key" to it, "text" to "", "modifiers" to modifiers) }
    val shortcut = event.isCtrlPressed || event.isMetaPressed
    if (shortcut && keyCode in KeyEvent.KEYCODE_A..KeyEvent.KEYCODE_Z) {
      return mapOf("key" to "", "text" to ('a' + (keyCode - KeyEvent.KEYCODE_A)).toString(), "modifiers" to modifiers)
    }
    val character = if (shortcut) event.getUnicodeChar(0) else event.unicodeChar
    if (character == 0 || (character and KeyCharacterMap.COMBINING_ACCENT) != 0 || Character.isISOControl(character)) {
      return null
    }
    return mapOf("key" to "", "text" to String(Character.toChars(character)), "modifiers" to modifiers)
  }

  private fun modifierBits(event: KeyEvent): Int {
    var bits = 0
    if (event.isAltPressed) bits = bits or 1
    if (event.isCtrlPressed) bits = bits or 2
    if (event.isMetaPressed) bits = bits or 4
    if (event.isShiftPressed) bits = bits or 8
    return bits
  }
}

class BrowserKeysModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("OpenBotBrowserKeys")

    View(BrowserKeysView::class) {
      Events("onKey")

      Prop("enabled") { view: BrowserKeysView, enabled: Boolean ->
        view.capturesKeys = enabled
      }

      AsyncFunction("capture") { view: BrowserKeysView ->
        view.capture()
      }
    }
  }
}
