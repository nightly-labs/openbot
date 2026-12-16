package run.openbot.mobile.wear.data

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit

object WearPreferences {
  private const val NAME = "run.openbot.mobile.watch"

  @Volatile private var shared: SharedPreferences? = null

  fun install(context: Context) {
    if (shared == null) shared = context.applicationContext.getSharedPreferences(NAME, Context.MODE_PRIVATE)
  }

  val preferences: SharedPreferences
    get() = shared ?: throw IllegalStateException("WearPreferences.install was not called.")

  fun string(key: String): String? = preferences.getString(key, null)

  fun putString(key: String, value: String?) {
    preferences.edit { if (value == null) remove(key) else putString(key, value) }
  }

  fun remove(vararg keys: String) {
    preferences.edit { keys.forEach(::remove) }
  }

  fun removePrefix(prefix: String) {
    val keys = preferences.all.keys.filter { it.startsWith(prefix) }
    if (keys.isNotEmpty()) remove(*keys.toTypedArray())
  }
}
