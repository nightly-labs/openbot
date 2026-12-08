package run.openbot.mobile.wear.surface

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import run.openbot.mobile.wear.MainActivity
import run.openbot.mobile.wear.complication.OpenBotComplicationService
import run.openbot.mobile.wear.core.AgentKey
import run.openbot.mobile.wear.tile.OpenBotTileService

object WearSurfaces {
  const val EXTRA_SERVER = "run.openbot.mobile.wear.extra.SERVER"
  const val EXTRA_AGENT = "run.openbot.mobile.wear.extra.AGENT"
  private const val DELAY_MS = 1_000L

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val lock = Any()
  @Volatile private var context: Context? = null
  private var pending: Job? = null

  fun install(context: Context) {
    if (this.context == null) this.context = context.applicationContext
  }

  fun update(context: Context) {
    val application = context.applicationContext
    runCatching { TileService.getUpdater(application).requestUpdate(OpenBotTileService::class.java) }
    runCatching {
      ComplicationDataSourceUpdateRequester.create(
        application,
        ComponentName(application, OpenBotComplicationService::class.java),
      ).requestUpdateAll()
    }
  }

  fun schedule() {
    synchronized(lock) {
      pending?.cancel()
      pending =
        scope.launch {
          delay(DELAY_MS)
          run()
        }
    }
  }

  fun flush() {
    val waiting = synchronized(lock) { pending != null }
    if (waiting) run()
  }

  private fun run() {
    synchronized(lock) {
      pending?.cancel()
      pending = null
    }
    context?.let(::update)
  }

  fun agentIntent(context: Context, agent: AgentKey): Intent =
    Intent(context, MainActivity::class.java)
      .setAction(Intent.ACTION_VIEW)
      .putExtra(EXTRA_SERVER, agent.serverId)
      .putExtra(EXTRA_AGENT, agent.id)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)

  fun agentOf(intent: Intent?): AgentKey? {
    val server = intent?.getStringExtra(EXTRA_SERVER) ?: return null
    val agent = intent.getStringExtra(EXTRA_AGENT) ?: return null
    return AgentKey(server, agent)
  }
}
