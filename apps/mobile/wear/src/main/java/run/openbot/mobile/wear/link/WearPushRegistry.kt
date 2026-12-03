package run.openbot.mobile.wear.link

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.tasks.await
import org.json.JSONException
import org.json.JSONObject
import run.openbot.mobile.wear.core.WatchCommand
import run.openbot.mobile.wear.core.WatchDirect
import run.openbot.mobile.wear.core.WatchDirectCredentials
import run.openbot.mobile.wear.core.WatchDirectFailure
import run.openbot.mobile.wear.core.WatchDirectServer
import run.openbot.mobile.wear.data.WearPreferences

object WearPushRegistry {
  const val RENEWAL_MS = 15 * 60 * 1000L
  const val FAILURE_RETRY_MS = 60 * 1000L

  private const val TOKEN_KEY = "openbot.watch.wear.push.token"
  private const val ANSWERED_KEY = "openbot.watch.wear.push.registered"
  private const val FAILED_KEY = "openbot.watch.wear.push.failed"

  private data class Answer(val token: String, val at: Long)

  fun firebaseReady(context: Context): Boolean =
    try {
      FirebaseApp.getApps(context).isNotEmpty() || FirebaseApp.initializeApp(context) != null
    } catch (_: Exception) {
      false
    }

  suspend fun loadToken(context: Context) {
    if (!firebaseReady(context)) return
    val token = runCatching { FirebaseMessaging.getInstance().token.await() }.getOrNull() ?: return
    save(token)
  }

  fun save(token: String) {
    if (token.isEmpty()) return
    WearPreferences.putString(TOKEN_KEY, token)
  }

  val token: String?
    get() = WearPreferences.string(TOKEN_KEY)

  suspend fun register(credentials: WatchDirectCredentials, direct: WatchDirect) {
    val token = token ?: return
    val now = System.currentTimeMillis()
    val answered = answers()
    val failed = failures()
    val due =
      credentials.servers.filter { server ->
        val failure = failed[server.serverId]
        if (failure != null && now - failure < FAILURE_RETRY_MS) return@filter false
        val answer = answered[server.serverId]
        if (answer == null || answer.token != token) return@filter true
        now - answer.at >= RENEWAL_MS
      }
    if (due.isEmpty()) return
    val updated = answered.toMutableMap()
    val updatedFailures = failed.toMutableMap()
    for (server in due) {
      if (accepted(direct, server, token, credentials)) {
        updated[server.serverId] = Answer(token, now)
        updatedFailures.remove(server.serverId)
      } else {
        updatedFailures[server.serverId] = now
      }
    }
    val known = credentials.servers.map { it.serverId }.toSet()
    saveAnswers(updated.filterKeys { it in known })
    saveFailures(updatedFailures.filterKeys { it in known })
  }

  private suspend fun accepted(
    direct: WatchDirect,
    server: WatchDirectServer,
    token: String,
    credentials: WatchDirectCredentials,
  ): Boolean =
    try {
      direct.run(WatchCommand.WearPush(token), server, credentials).ok
    } catch (failure: WatchDirectFailure.Status) {
      failure.code == 400
    } catch (_: WatchDirectFailure) {
      false
    }

  fun forget() {
    WearPreferences.remove(ANSWERED_KEY, FAILED_KEY)
  }

  private fun answers(): Map<String, Answer> {
    val json = parse(ANSWERED_KEY) ?: return emptyMap()
    return json.keys().asSequence().mapNotNull { key ->
      val item = json.optJSONObject(key) ?: return@mapNotNull null
      val token = item.optString("token").takeIf { it.isNotEmpty() } ?: return@mapNotNull null
      key to Answer(token, item.optLong("at"))
    }.toMap()
  }

  private fun failures(): Map<String, Long> {
    val json = parse(FAILED_KEY) ?: return emptyMap()
    return json.keys().asSequence().associateWith { json.optLong(it) }
  }

  private fun saveAnswers(answers: Map<String, Answer>) {
    val json = JSONObject()
    answers.forEach { (id, answer) -> json.put(id, JSONObject().put("token", answer.token).put("at", answer.at)) }
    WearPreferences.putString(ANSWERED_KEY, json.toString())
  }

  private fun saveFailures(failures: Map<String, Long>) {
    val json = JSONObject()
    failures.forEach { (id, at) -> json.put(id, at) }
    WearPreferences.putString(FAILED_KEY, json.toString())
  }

  private fun parse(key: String): JSONObject? =
    try {
      WearPreferences.string(key)?.let(::JSONObject)
    } catch (_: JSONException) {
      null
    }
}
