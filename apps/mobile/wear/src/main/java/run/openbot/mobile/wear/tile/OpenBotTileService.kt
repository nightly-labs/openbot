package run.openbot.mobile.wear.tile

import androidx.concurrent.futures.CallbackToFutureAdapter
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.material3.materialScopeWithResources
import androidx.wear.tiles.EventBuilders
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import run.openbot.mobile.wear.core.WatchText
import run.openbot.mobile.wear.data.ComplicationData
import run.openbot.mobile.wear.data.WidgetSource
import run.openbot.mobile.wear.link.WearRefresh
import run.openbot.mobile.wear.surface.SurfaceServers

class OpenBotTileService : TileService() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

  override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> =
    CallbackToFutureAdapter.getFuture { completer ->
      scope.launch {
        runCatching { tile(requestParams) }.fold(completer::set, completer::setException)
      }
      TILE_TASK
    }

  override fun onRecentInteractionEventsAsync(
    events: List<EventBuilders.TileInteractionEvent>,
  ): ListenableFuture<Void?> =
    CallbackToFutureAdapter.getFuture { completer ->
      val entered = events.any { it.eventType == EventBuilders.TileInteractionEvent.ENTER }
      if (entered && WidgetSource.ageMs >= STALE_MS) {
        scope.launch(Dispatchers.Main.immediate) {
          runCatching { WearRefresh.run(applicationContext, onlyWhenStale = true) }
          completer.set(null)
        }
      } else {
        completer.set(null)
      }
      REFRESH_TASK
    }

  override fun onDestroy() {
    scope.cancel()
    super.onDestroy()
  }

  private fun tile(request: RequestBuilders.TileRequest): TileBuilders.Tile {
    val now = System.currentTimeMillis()
    val configuration = request.deviceConfiguration
    val screen = TileScreen(configuration.screenWidthDp.toFloat(), configuration.screenHeightDp.toFloat(), configuration.fontScale)
    val click = TileActions.accept(request.currentState.lastClickableId)
    if (click is TileClick.Server) SurfaceServers.pinTile(click.serverId)
    val servers = SurfaceServers.servers
    val data = ComplicationData.load(SurfaceServers.tileServer(servers))
    val text = WatchText(WidgetSource.snapshot()?.text.orEmpty())
    if (click is TileClick.Decide) TileActions.start(applicationContext, click, data.agent?.takeIf { data.isReady }, text, screen)
    val content = TileContent.of(data, text, screen, servers, SurfaceServers.shownTileServer(servers), now)
    val entries = mutableListOf<Pair<Long, LayoutElementBuilders.LayoutElement>>()
    val ids = mutableListOf<String>()
    fun add(start: Long, build: TileLayout.() -> LayoutElementBuilders.LayoutElement) {
      val element =
        materialScopeWithResources(this, request.scope, configuration) {
          TileLayout(this@OpenBotTileService, this, content).let { layout -> layout.build().also { ids += layout.imageIds } }
        }
      entries += start to element
    }
    val outcome = content.outcome
    val agent = content.agent
    val approval = content.approval
    val pending = content.pending
    if (outcome != null) add(now) { outcome(outcome) }
    val start = outcome?.untilMs ?: now
    when {
      pending != null && outcome == null -> add(now) { pending(pending) }
      agent != null && approval != null -> {
        if (approval.canAllow && approval.armedAt > start) {
          add(start) { approval(agent, approval, armed = false) }
          add(approval.armedAt) { approval(agent, approval, armed = true) }
        } else {
          add(start) { approval(agent, approval, armed = true) }
        }
      }
      agent != null -> add(start) { card(agent) }
      else -> add(start) { buddy() }
    }
    return TileBuilders.Tile.Builder()
      .setResourcesVersion(Integer.toHexString(ids.distinct().sorted().hashCode()))
      .setFreshnessIntervalMillis(FRESHNESS_MS)
      .setTileTimeline(timeline(entries))
      .build()
  }

  private fun timeline(entries: List<Pair<Long, LayoutElementBuilders.LayoutElement>>): TimelineBuilders.Timeline {
    val builder = TimelineBuilders.Timeline.Builder()
    entries.forEachIndexed { index, (_, element) ->
      val entry = TimelineBuilders.TimelineEntry.Builder().setLayout(LayoutElementBuilders.Layout.fromLayoutElement(element))
      entries.getOrNull(index + 1)?.let { next ->
        entry.setValidity(TimelineBuilders.TimeInterval.Builder().setStartMillis(0L).setEndMillis(next.first).build())
      }
      builder.addTimelineEntry(entry.build())
    }
    return builder.build()
  }

  private companion object {
    const val FRESHNESS_MS = 15L * 60 * 1000
    const val STALE_MS = 60_000L
    const val TILE_TASK = "openbot-tile"
    const val REFRESH_TASK = "openbot-tile-refresh"
  }
}
