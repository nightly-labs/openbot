package run.openbot.mobile.wear.surface

import androidx.core.content.edit
import run.openbot.mobile.wear.data.ComplicationData
import run.openbot.mobile.wear.data.ComplicationServer
import run.openbot.mobile.wear.data.ComplicationStore
import run.openbot.mobile.wear.data.WearPreferences
import run.openbot.mobile.wear.data.WidgetSource

object SurfaceServers {
  private const val TILE_KEY = ComplicationData.SURFACE_PREFIX + "tile.server"
  private const val TILE_APP_KEY = ComplicationData.SURFACE_PREFIX + "tile.app"
  private const val COMPLICATION_KEY = ComplicationData.SURFACE_PREFIX + "complication."

  val servers: List<ComplicationServer>
    get() = ComplicationStore.stored()?.servers.orEmpty()

  fun tileServer(list: List<ComplicationServer> = servers): String? {
    val pinned = WearPreferences.string(TILE_KEY) ?: return null
    if (WearPreferences.string(TILE_APP_KEY) != WidgetSource.chosen) return null
    return pinned.takeIf { id -> list.any { it.id == id } }
  }

  fun shownTileServer(list: List<ComplicationServer>): ComplicationServer? {
    if (list.size < 2) return null
    val id = tileServer(list) ?: appServer(list)
    return list.firstOrNull { it.id == id }
  }

  fun nextTileServer(list: List<ComplicationServer>): ComplicationServer? {
    val shown = shownTileServer(list) ?: return null
    val index = list.indexOfFirst { it.id == shown.id }
    return list[(index + 1) % list.size]
  }

  fun pinTile(serverId: String) {
    val list = servers
    if (list.none { it.id == serverId }) return
    if (serverId == appServer(list)) {
      WearPreferences.remove(TILE_KEY, TILE_APP_KEY)
    } else {
      WearPreferences.preferences.edit {
        putString(TILE_KEY, serverId)
        putString(TILE_APP_KEY, WidgetSource.chosen)
      }
    }
  }

  fun complicationServer(instance: Int): String? =
    WearPreferences.string(COMPLICATION_KEY + instance)?.takeIf { id -> servers.any { it.id == id } }

  fun chooseComplicationServer(instance: Int, serverId: String?) {
    WearPreferences.putString(COMPLICATION_KEY + instance, serverId)
  }

  private fun appServer(list: List<ComplicationServer>): String = list.firstOrNull { it.id == WidgetSource.chosen }?.id ?: list.first().id
}
