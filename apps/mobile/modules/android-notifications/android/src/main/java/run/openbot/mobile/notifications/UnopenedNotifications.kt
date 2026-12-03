package run.openbot.mobile.notifications

import android.content.Context
import android.util.Log
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException

internal enum class UnopenedReason(val code: String) {
  KEYS_MISSING("keys-missing"),
  KEYS_LOCKED("keys-locked"),
  KEYS_BROKEN("keys-broken"),
  PAYLOAD_BROKEN("payload-broken"),
  NO_KEY("no-key"),
  CONTENT_BROKEN("content-broken"),
}

internal object UnopenedNotifications {
  const val IDENTIFIER = "openbot.unopened"
  private const val FILE = "push-notification-failures.json"
  private const val LIMIT = 50
  private const val TAG = "OpenBotNotifications"

  @Synchronized
  fun record(context: Context, reason: UnopenedReason, servers: Int) {
    Log.w(TAG, "Notification not opened: ${reason.code}, servers $servers")
    val target = File(context.filesDir, FILE)
    val entries = try {
      JSONArray(target.readText(Charsets.UTF_8))
    } catch (error: IOException) {
      JSONArray()
    } catch (error: JSONException) {
      JSONArray()
    }
    entries.put(
      JSONObject()
        .put("time", System.currentTimeMillis())
        .put("reason", reason.code)
        .put("servers", servers),
    )
    val kept = JSONArray()
    for (index in maxOf(0, entries.length() - LIMIT) until entries.length()) kept.put(entries.opt(index))
    try {
      AtomicFiles.write(target, kept.toString())
    } catch (error: IOException) {
      Log.w(TAG, "Notification failure not saved")
    }
  }
}

internal object AtomicFiles {
  fun write(target: File, text: String) {
    val temporary = File(target.parentFile, "${target.name}.tmp")
    FileOutputStream(temporary).use { stream ->
      stream.write(text.toByteArray(Charsets.UTF_8))
      stream.fd.sync()
    }
    if (!temporary.renameTo(target)) {
      temporary.delete()
      throw IOException("The file was not replaced")
    }
  }
}
