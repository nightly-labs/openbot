package run.openbot.mobile.wear.tile

import android.content.Context
import android.net.Uri
import androidx.core.net.toUri
import androidx.wear.tiles.TileService
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONException
import run.openbot.mobile.wear.core.AgentKey
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchErrorCode
import run.openbot.mobile.wear.core.WatchText
import run.openbot.mobile.wear.core.WatchWait
import run.openbot.mobile.wear.core.WearHaptic
import run.openbot.mobile.wear.core.WearHaptics
import run.openbot.mobile.wear.data.ComplicationAgent
import run.openbot.mobile.wear.data.ComplicationData
import run.openbot.mobile.wear.data.ComplicationWait
import run.openbot.mobile.wear.data.WatchStore
import run.openbot.mobile.wear.data.WearPreferences

sealed interface TileClick {
  val id: String

  data class Server(val serverId: String, val at: Long) : TileClick {
    override val id: String
      get() = Uri.Builder().scheme(SCHEME).authority(SERVER).appendQueryParameter(SERVER, serverId).appendQueryParameter(AT, at.toString()).build().toString()
  }

  data class Decide(val allow: Boolean, val agent: AgentKey, val requestId: String, val at: Long) : TileClick {
    override val id: String
      get() =
        Uri.Builder()
          .scheme(SCHEME)
          .authority(if (allow) ALLOW else DENY)
          .appendQueryParameter(SERVER, agent.serverId)
          .appendQueryParameter(AGENT, agent.id)
          .appendQueryParameter(REQUEST, requestId)
          .appendQueryParameter(AT, at.toString())
          .build()
          .toString()
  }

  companion object {
    private const val SCHEME = "openbot-tile"
    private const val SERVER = "server"
    private const val AGENT = "agent"
    private const val REQUEST = "request"
    private const val AT = "at"
    private const val ALLOW = "allow"
    private const val DENY = "deny"

    fun parse(id: String?): TileClick? {
      if (id.isNullOrEmpty()) return null
      val uri = runCatching { id.toUri() }.getOrNull() ?: return null
      if (uri.scheme != SCHEME) return null
      return when (uri.authority) {
        SERVER -> {
          val server = uri.getQueryParameter(SERVER) ?: return null
          Server(server, uri.getQueryParameter(AT)?.toLongOrNull() ?: 0L)
        }
        ALLOW, DENY -> {
          val server = uri.getQueryParameter(SERVER) ?: return null
          val agent = uri.getQueryParameter(AGENT) ?: return null
          val request = uri.getQueryParameter(REQUEST) ?: return null
          Decide(uri.authority == ALLOW, AgentKey(server, agent), request, uri.getQueryParameter(AT)?.toLongOrNull() ?: 0L)
        }
        else -> null
      }
    }
  }
}

data class TileOutcome(val agent: AgentKey, val text: String, val success: Boolean, val untilMs: Long)

object TileActions {
  const val ARM_DELAY_MS = 1_000L
  private const val SUCCESS_MS = 2_500L
  private const val FAILURE_MS = 4_000L
  private const val READY_WAIT_MS = 10_000L
  private const val HANDLED_LIMIT = 20
  private const val SEEN_LIMIT = 20
  private const val HANDLED_KEY = ComplicationData.SURFACE_PREFIX + "tile.handled"
  private const val LAST_CLICK_KEY = ComplicationData.SURFACE_PREFIX + "tile.lastClick"
  private const val CLICK_LIFETIME_MS = 60_000L

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val lock = Any()
  private val pending = mutableMapOf<String, TileClick.Decide>()
  private val firstSeen = linkedMapOf<String, Long>()
  private var outcome: TileOutcome? = null
  fun accept(clickId: String?): TileClick? =
    synchronized(lock) {
      if (clickId.isNullOrEmpty() || clickId == WearPreferences.string(LAST_CLICK_KEY)) return null
      WearPreferences.putString(LAST_CLICK_KEY, clickId)
      TileClick.parse(clickId)
    }

  fun pending(agent: AgentKey): TileClick.Decide? = synchronized(lock) { pending.values.firstOrNull { it.agent == agent } }

  fun outcome(now: Long): TileOutcome? = synchronized(lock) { outcome?.takeIf { it.untilMs > now } }

  fun armedAt(requestId: String, now: Long): Long =
    synchronized(lock) {
      firstSeen.getOrPut(requestId) { now + ARM_DELAY_MS }.also {
        while (firstSeen.size > SEEN_LIMIT) firstSeen.remove(firstSeen.keys.first())
      }
    }

  fun start(context: Context, click: TileClick.Decide, shown: ComplicationAgent?, text: WatchText, screen: TileScreen) {
    val application = context.applicationContext
    val wait = shown?.wait
    val now = System.currentTimeMillis()
    val recent = click.at in (now - CLICK_LIFETIME_MS)..now
    val armed = recent && (!click.allow || synchronized(lock) { firstSeen[click.requestId]?.let { now >= it } ?: false })
    val current =
      shown != null &&
        shown.key == click.agent &&
        wait != null &&
        wait.isApproval &&
        wait.requestId == click.requestId &&
        armed &&
        (!click.allow || TileApprovalFit.canAllow(wait, TileContent.whereLine(wait, text), screen))
    val target = wait?.takeIf { current }
    synchronized(lock) {
      if (click.requestId in pending || click.requestId in handled()) return
      if (target != null) pending[click.requestId] = click
    }
    if (target == null) {
      finish(application, click, text(TextKey.error(WatchErrorCode.Inactive)), success = false, haptic = true)
      return
    }
    scope.launch { run(application, click, target, screen) }
  }

  private suspend fun run(context: Context, click: TileClick.Decide, expected: ComplicationWait, screen: TileScreen) {
    val store = WatchStore.get(context)
    val ready = withTimeoutOrNull(READY_WAIT_MS) { store.state.first { it.canAct } } != null
    val text = store.text
    if (!ready) {
      finish(context, click, text(TextKey.error(WatchErrorCode.Timeout)), success = false, haptic = true)
      return
    }
    val agent = store.state.value.agent(click.agent)
    val wait = (agent?.wait as? WatchWait.Approval)?.wait
    val same =
      agent != null &&
        wait != null &&
        wait.requestId == click.requestId &&
        wait.title == expected.title &&
        wait.body == expected.body &&
        wait.location == expected.where
    val allowed = !click.allow || (wait != null && ComplicationWait.of(agent?.wait)?.let { TileApprovalFit.canAllow(it, TileContent.whereLine(it, text), screen) } == true)
    if (agent == null || !same || !allowed) {
      finish(context, click, text(TextKey.error(WatchErrorCode.Inactive)), success = false, haptic = true)
      return
    }
    val ok = if (click.allow) store.approve(agent, click.requestId) else store.deny(agent, click.requestId)
    val message =
      if (ok) {
        text(if (click.allow) TextKey.DONE_ALLOWED else TextKey.DONE_DENIED)
      } else {
        store.state.value.feedback?.takeIf { !it.success }?.text ?: text(TextKey.error(WatchErrorCode.Failed))
      }
    if (ok) remember(click.requestId)
    finish(context, click, message, success = ok, haptic = false)
  }

  private fun finish(context: Context, click: TileClick.Decide, message: String, success: Boolean, haptic: Boolean) {
    if (haptic) WearHaptics.play(if (success) WearHaptic.Success else WearHaptic.Failure)
    synchronized(lock) {
      pending.remove(click.requestId)
      val until = System.currentTimeMillis() + if (success) SUCCESS_MS else FAILURE_MS
      outcome = TileOutcome(click.agent, message, success, until)
    }
    runCatching { TileService.getUpdater(context).requestUpdate(OpenBotTileService::class.java) }
  }

  private fun handled(): List<String> =
    try {
      WearPreferences.string(HANDLED_KEY)?.let { stored ->
        val array = JSONArray(stored)
        (0 until array.length()).map(array::getString)
      } ?: emptyList()
    } catch (_: JSONException) {
      emptyList()
    }

  private fun remember(requestId: String) {
    synchronized(lock) {
      val next = (handled() + requestId).takeLast(HANDLED_LIMIT)
      WearPreferences.putString(HANDLED_KEY, JSONArray(next).toString())
    }
  }
}
