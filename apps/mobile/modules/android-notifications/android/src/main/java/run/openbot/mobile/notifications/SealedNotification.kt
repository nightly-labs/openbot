package run.openbot.mobile.notifications

import android.content.Context
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException

internal data class OpenedNotification(
  val serverId: String,
  val agentId: String,
  val threadId: String?,
  val kind: String,
  val title: String,
  val body: String,
  /**
   * The member's total unread count sealed by the host, when it sent one. Hosts that predate
   * the field seal payloads without it, so it stays null there and the badge shows no number.
   */
  val unreadCount: Int?,
  /** Set when the phone has more than one server, so the notification says which one it is. */
  val serverName: String?,
) {
  /** The notification data that the app reads, as `NotificationService.swift` gives it on iOS. */
  fun data(): JSONObject =
    JSONObject()
      .put("serverId", serverId)
      .put("agentId", agentId)
      .put("threadId", threadId ?: JSONObject.NULL)
      .put("kind", kind)
}

/**
 * Opens a notification that an OpenBot host sealed, with the keys of each server that the app writes
 * into `push-notifications.json` in its files folder (`android-push-notifications.android.ts`).
 *
 * The seal is the one of `live-activity-seal.ts` in `@openbot/team-client`: a keystream of
 * HMAC-SHA256 blocks over a 16-byte nonce and a 32-bit counter, then a 16-byte HMAC-SHA256 tag over
 * the nonce and the ciphertext, as base64url. `NotificationService.swift` opens it on iOS.
 */
internal object SealedNotification {
  private const val KEYS_FILE = "push-notifications.json"

  class ServerKeys(val serverId: String, val name: String, val seal: ByteArray, val tag: ByteArray)

  class Keys(val servers: List<ServerKeys>, val unreadable: String?, val failure: UnopenedReason?)

  class Opening(val notification: OpenedNotification?, val failure: UnopenedReason?)

  private fun failed(reason: UnopenedReason) = Opening(null, reason)

  fun open(sealed: String, keys: Keys): Opening {
    keys.failure?.let { return failed(it) }
    val servers = keys.servers
    val bytes = Seal.read(sealed) ?: return failed(UnopenedReason.PAYLOAD_BROKEN)
    for (server in servers) {
      val plain = Seal.open(bytes, server.seal, server.tag) ?: continue
      val json = try {
        JSONObject(plain)
      } catch (error: JSONException) {
        return failed(UnopenedReason.CONTENT_BROKEN)
      }
      // A host seals with the keys of its own server only, so it cannot speak for another one.
      if (json.opt("serverId") != server.serverId) return failed(UnopenedReason.CONTENT_BROKEN)
      val agentId = json.opt("agentId") as? String ?: return failed(UnopenedReason.CONTENT_BROKEN)
      val kind = json.opt("kind") as? String ?: return failed(UnopenedReason.CONTENT_BROKEN)
      val title = json.opt("title") as? String ?: return failed(UnopenedReason.CONTENT_BROKEN)
      val text = json.opt("body") as? String ?: return failed(UnopenedReason.CONTENT_BROKEN)
      val opened = OpenedNotification(
        serverId = server.serverId,
        agentId = agentId,
        threadId = json.opt("threadId") as? String,
        kind = kind,
        title = title,
        body = text,
        unreadCount = if (json.has("unreadCount")) json.optInt("unreadCount") else null,
        serverName = if (servers.size > 1) server.name else null,
      )
      return Opening(opened, null)
    }
    return failed(UnopenedReason.NO_KEY)
  }

  fun loadKeys(context: Context): Keys {
    val file = File(context.filesDir, KEYS_FILE)
    if (!file.exists()) return Keys(emptyList(), null, UnopenedReason.KEYS_MISSING)
    val text = try {
      file.readText(Charsets.UTF_8)
    } catch (error: IOException) {
      return Keys(emptyList(), null, UnopenedReason.KEYS_LOCKED)
    }
    val json = try {
      JSONObject(text)
    } catch (error: JSONException) {
      return Keys(emptyList(), null, UnopenedReason.KEYS_BROKEN)
    }
    if ((json.opt("version") as? Number)?.toInt() != 1) return Keys(emptyList(), null, UnopenedReason.KEYS_BROKEN)
    val unreadable = (json.opt("unreadable") as? String)?.takeIf { it.isNotEmpty() }
    val servers = json.opt("servers") as? JSONArray ?: return Keys(emptyList(), unreadable, null)
    return Keys(serverKeys(servers), unreadable, null)
  }

  private fun serverKeys(servers: JSONArray): List<ServerKeys> =
    (0 until servers.length()).mapNotNull { index ->
      val server = servers.opt(index) as? JSONObject ?: return@mapNotNull null
      val serverId = server.opt("serverId") as? String ?: return@mapNotNull null
      val name = server.opt("name") as? String ?: return@mapNotNull null
      val seal = (server.opt("seal") as? String)?.let { Seal.decodeBase64Url(it) } ?: return@mapNotNull null
      val tag = (server.opt("tag") as? String)?.let { Seal.decodeBase64Url(it) } ?: return@mapNotNull null
      if (seal.isEmpty() || tag.isEmpty()) return@mapNotNull null
      ServerKeys(serverId, name, seal, tag)
    }
}
