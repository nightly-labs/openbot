package run.openbot.watch

import com.google.android.gms.tasks.Task
import com.google.android.gms.wearable.CapabilityInfo
import com.google.android.gms.wearable.WearableListenerService

class WatchListenerService : WearableListenerService() {
  override fun onRequest(nodeId: String, path: String, request: ByteArray): Task<ByteArray> =
    WatchLink.receive(this, path, request)

  override fun onCapabilityChanged(info: CapabilityInfo) {
    WatchLink.activate(this)
    WatchLink.refresh()
  }
}
