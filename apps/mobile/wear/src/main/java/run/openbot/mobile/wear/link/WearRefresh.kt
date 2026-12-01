package run.openbot.mobile.wear.link

import android.content.Context
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import run.openbot.mobile.wear.data.WatchStore
import run.openbot.mobile.wear.data.WidgetSource
import run.openbot.mobile.wear.surface.WearSurfaces

object WearRefresh {
  const val FRESHNESS_MS = 5_000L

  private var running: CompletableDeferred<Unit>? = null

  suspend fun run(context: Context, onlyWhenStale: Boolean) {
    withContext(Dispatchers.Main.immediate) {
      running?.let {
        it.await()
        return@withContext
      }
      val task = CompletableDeferred<Unit>()
      running = task
      try {
        val store = WatchStore.get(context)
        if (!onlyWhenStale || WidgetSource.ageMs >= FRESHNESS_MS) store.backgroundRefresh()
        store.registerPushNow()
        WearSurfaces.flush()
      } finally {
        running = null
        task.complete(Unit)
      }
    }
  }
}
