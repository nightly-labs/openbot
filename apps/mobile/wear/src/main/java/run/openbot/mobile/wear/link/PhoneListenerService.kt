package run.openbot.mobile.wear.link

import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.WearableListenerService
import kotlinx.coroutines.runBlocking
import run.openbot.mobile.wear.data.WatchStore

class PhoneListenerService : WearableListenerService() {
  override fun onDataChanged(events: DataEventBuffer) {
    val items =
      events.filter { it.type == DataEvent.TYPE_CHANGED && it.dataItem.uri.path == PhoneLink.SNAPSHOT_PATH }.map { it.dataItem.freeze() }
    if (items.isEmpty()) return
    runBlocking {
      val store = WatchStore.get(applicationContext)
      for (item in items) {
        val read = runCatching { PhoneLink.readItem(applicationContext, item) }.getOrNull() ?: continue
        store.receivePhoneSnapshot(read, live = false)
      }
    }
  }
}
