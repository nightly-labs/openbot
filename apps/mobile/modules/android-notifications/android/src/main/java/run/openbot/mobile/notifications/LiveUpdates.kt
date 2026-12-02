package run.openbot.mobile.notifications

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Shader
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.security.MessageDigest

internal class VoiceCallLabels(val mute: String, val unmute: String, val end: String)

internal object LiveUpdates {
  const val CHANNEL_ID = "openbot.live-updates"
  const val AVATAR_FOLDER = "live-update-avatars"
  const val ACTION_STALE = "run.openbot.mobile.notifications.LIVE_UPDATE_STALE"
  const val ACTION_VOICE_CALL = "run.openbot.mobile.notifications.VOICE_CALL_COMMAND"
  const val EXTRA_KIND = "kind"
  const val EXTRA_COMMAND = "command"
  const val EXTRA_CALL_ID = "callId"
  const val KIND_AGENT = "agent"
  const val KIND_VOICE_CALL = "voice-call"

  private const val AGENT_NOTIFICATION_ID = 7_101
  private const val VOICE_CALL_NOTIFICATION_ID = 7_102
  private const val AGENT_STATE_FILE = "live-update-agent.json"
  private const val VOICE_CALL_STATE_FILE = "live-update-voice-call.json"
  private const val KEYS_FILE = "live-update-keys.json"
  private const val CLOCK_PREFERENCES = "openbot.live-updates.clock"
  private const val HOST_CLOCK_OFFSET = "hostOffsetSeconds"
  private const val CLOCK_KEY = "clockKey"
  private const val STALE_TINT = "#8E8E93"
  private const val MAX_ACTIONS = 3
  private const val AVATAR_PIXELS = 192

  @Volatile
  var voiceCallCommands: ((command: String, callId: String) -> Unit)? = null

  private val lock = Any()

  fun showAgent(context: Context, props: String, staleAt: Long?): Long {
    synchronized(lock) {
      val startedAt = System.currentTimeMillis()
      postAgent(context, JSONObject(props), startedAt, staleAt, localUpdatedAt(context, 0))
      return startedAt
    }
  }

  fun updateAgent(context: Context, props: String, staleAt: Long?): Boolean {
    synchronized(lock) {
      if (!agentShown(context)) return false
      val state = readState(context, AGENT_STATE_FILE) ?: return false
      val updatedAt = localUpdatedAt(context, sameClockUpdatedAt(context, state))
      postAgent(context, JSONObject(props), state.optLong("startedAt"), staleAt, updatedAt)
      return true
    }
  }

  fun agentStartedAt(context: Context): Long? {
    synchronized(lock) {
      if (!agentShown(context)) return null
      return readState(context, AGENT_STATE_FILE)?.optLong("startedAt")?.takeIf { it > 0 }
    }
  }

  fun agentShown(context: Context): Boolean = shown(context, AGENT_NOTIFICATION_ID)

  fun agentEndedByHost(context: Context): Boolean {
    synchronized(lock) {
      if (agentShown(context)) return false
      return readState(context, AGENT_STATE_FILE)?.optBoolean("endedByHost") == true
    }
  }

  fun endAgent(context: Context) {
    synchronized(lock) {
      NotificationManagerCompat.from(context).cancel(AGENT_NOTIFICATION_ID)
      cancelStale(context, KIND_AGENT)
      File(context.filesDir, AGENT_STATE_FILE).delete()
    }
  }

  fun applyPush(context: Context, data: Map<String, String>) {
    synchronized(lock) {
      val timestamp = data["timestamp"]?.toLongOrNull() ?: return
      if (!agentShown(context)) return
      val state = readState(context, AGENT_STATE_FILE) ?: return
      if (timestamp < sameClockUpdatedAt(context, state)) return
      saveHostClockOffset(context, timestamp)
      if (data["liveUpdate"] == "end") {
        NotificationManagerCompat.from(context).cancel(AGENT_NOTIFICATION_ID)
        cancelStale(context, KIND_AGENT)
        writeState(
          context,
          AGENT_STATE_FILE,
          JSONObject()
            .put("startedAt", state.optLong("startedAt"))
            .put("updatedAt", timestamp)
            .put(CLOCK_KEY, clockKey(context))
            .put("endedByHost", true),
        )
        return
      }
      val sealed = data["sealed"] ?: return
      val staleAt = data["staleAt"]?.toLongOrNull()?.let { it * 1_000 }
      val opened = openSealed(context, sealed)
      val props = opened ?: fallbackProps(context) ?: return
      postAgent(context, props, state.optLong("startedAt"), staleAt, timestamp, stale = opened == null)
    }
  }

  fun markStale(context: Context, kind: String) {
    synchronized(lock) {
      markStaleLocked(context, kind)
    }
  }

  private fun markStaleLocked(context: Context, kind: String) {
    when (kind) {
      KIND_AGENT -> {
        if (!agentShown(context)) return
        val state = readState(context, AGENT_STATE_FILE) ?: return
        val props = state.optJSONObject("props") ?: return
        NotificationManagerCompat.from(context).notifyIfAllowed(
          AGENT_NOTIFICATION_ID,
          agentNotification(context, props, state.optLong("startedAt"), stale = true),
        )
      }
      KIND_VOICE_CALL -> {
        if (!shown(context, VOICE_CALL_NOTIFICATION_ID)) return
        val state = readState(context, VOICE_CALL_STATE_FILE) ?: return
        val props = state.optJSONObject("props") ?: return
        val labels = state.optJSONObject("labels") ?: return
        NotificationManagerCompat.from(context).notifyIfAllowed(
          VOICE_CALL_NOTIFICATION_ID,
          voiceCallNotification(context, props, readLabels(labels), stale = true),
        )
      }
    }
  }

  fun showVoiceCall(context: Context, props: String, staleAt: Long?, labels: VoiceCallLabels) {
    synchronized(lock) {
      val json = JSONObject(props)
      ensureChannel(context)
      val labelsJson = JSONObject().put("mute", labels.mute).put("unmute", labels.unmute).put("end", labels.end)
      writeState(context, VOICE_CALL_STATE_FILE, JSONObject().put("props", json).put("labels", labelsJson))
      NotificationManagerCompat.from(context).notifyIfAllowed(
        VOICE_CALL_NOTIFICATION_ID,
        voiceCallNotification(context, json, labels, stale = false),
      )
      scheduleStale(context, KIND_VOICE_CALL, staleAt)
    }
  }

  fun endVoiceCall(context: Context) {
    synchronized(lock) {
      NotificationManagerCompat.from(context).cancel(VOICE_CALL_NOTIFICATION_ID)
      cancelStale(context, KIND_VOICE_CALL)
      File(context.filesDir, VOICE_CALL_STATE_FILE).delete()
    }
  }

  private fun postAgent(
    context: Context,
    props: JSONObject,
    startedAt: Long,
    staleAt: Long?,
    updatedAt: Long,
    stale: Boolean = false,
  ) {
    ensureChannel(context)
    writeState(
      context,
      AGENT_STATE_FILE,
      JSONObject()
        .put("startedAt", startedAt)
        .put("updatedAt", updatedAt)
        .put(CLOCK_KEY, clockKey(context))
        .put("props", props),
    )
    NotificationManagerCompat.from(context).notifyIfAllowed(
      AGENT_NOTIFICATION_ID,
      agentNotification(context, props, startedAt, stale),
    )
    if (stale) cancelStale(context, KIND_AGENT) else scheduleStale(context, KIND_AGENT, staleAt)
  }

  private fun agentNotification(context: Context, props: JSONObject, startedAt: Long, stale: Boolean): Notification {
    val tint = parseColor(if (stale) STALE_TINT else props.optString("tint"))
    val label = if (stale) props.optString("staleLabel") else props.optString("label")
    val detail = plainText(if (stale) props.optString("staleDetail") else props.optString("detail"))
    val title = props.optString("title")
    val appName = props.optString("appName")
    val tapUrl = props.optString("tapUrl")
    val agents = if (stale) emptyList() else objects(props.optJSONArray("agents"))
    val rows = if (stale) emptyList() else objects(props.optJSONArray("rows"))
    val buttons = if (stale) emptyList() else objects(props.optJSONArray("buttons"))
    val footer = if (stale) "" else props.optString("footer")
    val lines = when {
      agents.isNotEmpty() -> agents.map { "${it.optString("name")}  ${it.optInt("count")}" }
      rows.size > 1 -> rows.map { "${it.optString("name")}: ${plainText(it.optString("text"))}" }
      else -> listOf(detail)
    }.filter { it.isNotBlank() }
    val text = lines.joinToString("\n")
    val bigText = if (footer.isBlank()) text else "$text\n$footer"
    val contentTitle = if (agents.isNotEmpty() || title.isBlank()) label else title
    val compact = if (stale) "…" else props.optString("compact")
    val avatar = if (agents.isNotEmpty()) agents.first().optString("avatar") else props.optString("avatar")
    val publicVersion = baseBuilder(context, tint, startedAt, ongoing = !stale)
      .setContentTitle(appName.ifBlank { label })
      .setContentText(label)
      .setContentIntent(viewIntent(context, tapUrl, 0))
      .build()
    val builder = baseBuilder(context, tint, startedAt, ongoing = !stale)
      .setContentTitle(contentTitle)
      .setContentText(lines.firstOrNull() ?: "")
      .setSubText(if (contentTitle == label) appName else label)
      .setStyle(NotificationCompat.BigTextStyle().bigText(bigText))
      .setContentIntent(viewIntent(context, tapUrl, 0))
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .setPublicVersion(publicVersion)
    if (compact.isNotBlank()) builder.setShortCriticalText(compact)
    if (!stale && props.optString("mode") == "working") builder.setProgress(0, 0, true)
    avatarBitmap(context, avatar)?.let { builder.setLargeIcon(it) }
    val actions = if (agents.isNotEmpty()) {
      val more = props.optString("moreLabel")
      val shown = if (more.isBlank()) agents.take(MAX_ACTIONS) else agents.take(MAX_ACTIONS - 1)
      shown.map { it.optString("name") to it.optString("url") } +
        (if (more.isBlank()) emptyList() else listOf(more to props.optString("listUrl")))
    } else {
      buttons.take(MAX_ACTIONS).map { it.optString("label") to it.optString("url") }
    }
    actions.forEachIndexed { index, (actionLabel, url) ->
      if (actionLabel.isNotBlank() && url.isNotBlank()) {
        builder.addAction(0, actionLabel, viewIntent(context, url, index + 1))
      }
    }
    return builder.build()
  }

  private fun voiceCallNotification(
    context: Context,
    props: JSONObject,
    labels: VoiceCallLabels,
    stale: Boolean,
  ): Notification {
    val callId = props.optString("callId")
    val muted = props.optBoolean("muted")
    val startedAt = props.optLong("startedAt").takeIf { it > 0 } ?: System.currentTimeMillis()
    val builder = baseBuilder(context, parseColor(props.optString("tint")), startedAt, ongoing = !stale)
      .setContentTitle(props.optString("name"))
      .setContentText(if (stale) props.optString("endedLabel") else props.optString("status"))
      .setContentIntent(viewIntent(context, props.optString("url"), 0))
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
    if (!stale) {
      builder.setShowWhen(true).setUsesChronometer(true)
      builder.addAction(
        0,
        if (muted) labels.unmute else labels.mute,
        voiceCallIntent(context, if (muted) "unmute" else "mute", callId, 1),
      )
      builder.addAction(0, labels.end, voiceCallIntent(context, "end", callId, 2))
    }
    val avatar = props.optString("avatar")
    avatarBitmap(context, avatar, circle = props.optBoolean("photo"))?.let { builder.setLargeIcon(it) }
    return builder.build()
  }

  private fun localUpdatedAt(context: Context, previous: Long): Long {
    val preferences = context.getSharedPreferences(CLOCK_PREFERENCES, Context.MODE_PRIVATE)
    if (preferences.getString(CLOCK_KEY, null) != clockKey(context)) return previous
    val hostNow = System.currentTimeMillis() / 1_000 + preferences.getLong(HOST_CLOCK_OFFSET, 0)
    return maxOf(previous, hostNow)
  }

  private fun sameClockUpdatedAt(context: Context, state: JSONObject): Long =
    if (state.optString(CLOCK_KEY) == clockKey(context)) state.optLong("updatedAt") else 0

  private fun clockKey(context: Context): String {
    val seal = readKeys(context)?.optString("seal").orEmpty()
    val digest = MessageDigest.getInstance("SHA-256").digest(seal.toByteArray(Charsets.UTF_8))
    return digest.joinToString("") { "%02x".format(it) }
  }

  private fun saveHostClockOffset(context: Context, hostTimestamp: Long) {
    context.getSharedPreferences(CLOCK_PREFERENCES, Context.MODE_PRIVATE)
      .edit()
      .putLong(HOST_CLOCK_OFFSET, hostTimestamp - System.currentTimeMillis() / 1_000)
      .putString(CLOCK_KEY, clockKey(context))
      .apply()
  }

  private fun baseBuilder(context: Context, tint: Int, startedAt: Long, ongoing: Boolean): NotificationCompat.Builder =
    NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(smallIcon(context))
      .setColor(tint)
      .setOngoing(ongoing)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setShowWhen(false)
      .setWhen(startedAt)
      .setCategory(NotificationCompat.CATEGORY_STATUS)
      .setRequestPromotedOngoing(ongoing)

  private fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    val name = context.applicationInfo.loadLabel(context.packageManager).toString()
    val channel = NotificationChannel(CHANNEL_ID, name, NotificationManager.IMPORTANCE_DEFAULT).apply {
      setSound(null, null)
      enableVibration(false)
      setShowBadge(false)
    }
    manager.createNotificationChannel(channel)
  }

  fun setChannelName(context: Context, name: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    ensureChannel(context)
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    val channel = manager.getNotificationChannel(CHANNEL_ID) ?: return
    if (channel.name == name) return
    channel.name = name
    manager.createNotificationChannel(channel)
  }

  private fun shown(context: Context, id: Int): Boolean {
    val manager = context.getSystemService(NotificationManager::class.java) ?: return false
    return manager.activeNotifications.any { it.id == id && it.packageName == context.packageName }
  }

  @SuppressLint("MissingPermission")
  private fun NotificationManagerCompat.notifyIfAllowed(id: Int, notification: Notification) {
    if (!areNotificationsEnabled()) return
    try {
      notify(id, notification)
    } catch (error: SecurityException) {
      return
    }
  }

  private fun viewIntent(context: Context, url: String, code: Int): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url.ifBlank { LIST_URL }))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      code,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun voiceCallIntent(context: Context, command: String, callId: String, code: Int): PendingIntent {
    val intent = Intent(context, LiveUpdateReceiver::class.java)
      .setAction(ACTION_VOICE_CALL)
      .putExtra(EXTRA_COMMAND, command)
      .putExtra(EXTRA_CALL_ID, callId)
    return PendingIntent.getBroadcast(
      context,
      code,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun staleIntent(context: Context, kind: String, flags: Int): PendingIntent? {
    val intent = Intent(context, LiveUpdateReceiver::class.java)
      .setAction(ACTION_STALE)
      .putExtra(EXTRA_KIND, kind)
    val code = if (kind == KIND_AGENT) 1 else 2
    return PendingIntent.getBroadcast(context, code, intent, flags or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun scheduleStale(context: Context, kind: String, staleAt: Long?) {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    if (staleAt == null) {
      cancelStale(context, kind)
      return
    }
    val intent = staleIntent(context, kind, PendingIntent.FLAG_UPDATE_CURRENT) ?: return
    alarms.set(AlarmManager.RTC, staleAt, intent)
  }

  private fun cancelStale(context: Context, kind: String) {
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    val intent = staleIntent(context, kind, PendingIntent.FLAG_NO_CREATE) ?: return
    alarms.cancel(intent)
    intent.cancel()
  }

  private fun openSealed(context: Context, sealed: String): JSONObject? {
    val keys = readKeys(context) ?: return null
    val seal = keys.optString("seal").takeIf { it.isNotEmpty() }?.let { Seal.decodeBase64Url(it) } ?: return null
    val tag = keys.optString("tag").takeIf { it.isNotEmpty() }?.let { Seal.decodeBase64Url(it) } ?: return null
    val bytes = Seal.read(sealed) ?: return null
    val text = Seal.open(bytes, seal, tag) ?: return null
    return try {
      JSONObject(text)
    } catch (error: JSONException) {
      null
    }
  }

  private fun fallbackProps(context: Context): JSONObject? = readKeys(context)?.optJSONObject("fallback")

  private fun readKeys(context: Context): JSONObject? {
    val json = readJson(File(context.filesDir, KEYS_FILE)) ?: return null
    return if (json.optInt("version") == 1) json else null
  }

  private fun readState(context: Context, name: String): JSONObject? = readJson(File(context.filesDir, name))

  private fun writeState(context: Context, name: String, value: JSONObject) {
    try {
      File(context.filesDir, name).writeText(value.toString(), Charsets.UTF_8)
    } catch (error: IOException) {
      return
    }
  }

  private fun readJson(file: File): JSONObject? = try {
    if (file.isFile) JSONObject(file.readText(Charsets.UTF_8)) else null
  } catch (error: IOException) {
    null
  } catch (error: JSONException) {
    null
  }

  private fun readLabels(json: JSONObject) =
    VoiceCallLabels(json.optString("mute"), json.optString("unmute"), json.optString("end"))

  private fun objects(array: JSONArray?): List<JSONObject> =
    if (array == null) emptyList() else (0 until array.length()).mapNotNull { array.optJSONObject(it) }

  private fun plainText(value: String): String =
    value
      .replace(Regex("""\[([^\]]+)]\([^)]*\)"""), "$1")
      .replace(Regex("""\*\*(.+?)\*\*"""), "$1")
      .replace(Regex("""__(.+?)__"""), "$1")
      .replace(Regex("""`([^`]+)`"""), "$1")
      .replace(Regex("""~~(.+?)~~"""), "$1")

  private fun parseColor(value: String): Int = try {
    Color.parseColor(normalizedColor(value))
  } catch (error: IllegalArgumentException) {
    Color.parseColor(STALE_TINT)
  }

  private fun normalizedColor(value: String): String {
    val hex = value.removePrefix("#")
    return if (hex.length == 8) "#${hex.substring(6)}${hex.substring(0, 6)}" else "#$hex"
  }

  private fun smallIcon(context: Context): Int {
    val icon = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    return if (icon != 0) icon else context.applicationInfo.icon
  }

  private fun avatarBitmap(context: Context, name: String, circle: Boolean? = null): Bitmap? {
    if (name.isEmpty() || name.contains('/') || name == "..") return null
    val file = File(File(context.filesDir, AVATAR_FOLDER), name)
    if (!file.isFile) return null
    val bitmap = NotificationAvatars.decode(file.path) ?: return null
    val round = circle ?: !name.startsWith("avatar-bloub-")
    return if (round) circleCrop(bitmap) else bitmap
  }

  private fun circleCrop(source: Bitmap): Bitmap {
    val side = minOf(source.width, source.height, AVATAR_PIXELS)
    val output = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888)
    val scale = side.toFloat() / minOf(source.width, source.height)
    val bitmapShader = BitmapShader(source, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply {
      val matrix = android.graphics.Matrix()
      matrix.setScale(scale, scale)
      matrix.postTranslate(
        (side - source.width * scale) / 2f,
        (side - source.height * scale) / 2f,
      )
      setLocalMatrix(matrix)
    }
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = bitmapShader }
    Canvas(output).drawCircle(side / 2f, side / 2f, side / 2f, paint)
    return output
  }

  private const val LIST_URL = "openbot://live-activity?list=1"
}
