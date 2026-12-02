package run.openbot.mobile.wear.link

import android.content.Context
import android.net.Uri
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.Node
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import run.openbot.mobile.wear.core.WatchCommand
import run.openbot.mobile.wear.core.WatchResult

data class PhoneLinkState(val activated: Boolean = false, val reachable: Boolean = false)

data class PhoneSnapshotItem(val json: String, val ts: Long)

class PhoneLink(context: Context) {
  companion object {
    const val PHONE_CAPABILITY = "openbot_phone_app"
    const val COMMAND_PATH = "/openbot/watch/command"
    const val SNAPSHOT_PATH = "/openbot/watch/snapshot"
    const val PAYLOAD_KEY = "payload"
    const val TIME_KEY = "ts"
    val snapshotUri: Uri = Uri.parse("wear://*$SNAPSHOT_PATH")

    suspend fun readItem(context: Context, item: DataItem): PhoneSnapshotItem? {
      if (item.uri.path != SNAPSHOT_PATH) return null
      val map = DataMapItem.fromDataItem(item).dataMap
      val asset = map.getAsset(PAYLOAD_KEY) ?: return null
      val ts = map.getLong(TIME_KEY, 0L)
      val descriptor = Wearable.getDataClient(context).getFdForAsset(asset).await()
      val bytes = withContext(Dispatchers.IO) { descriptor.inputStream.use { it.readBytes() } }
      return PhoneSnapshotItem(bytes.toString(Charsets.UTF_8), ts)
    }
  }

  private val application = context.applicationContext
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val capabilities = Wearable.getCapabilityClient(application)
  private val messages = Wearable.getMessageClient(application)
  private val data = Wearable.getDataClient(application)
  private val mutableState = MutableStateFlow(PhoneLinkState())
  private var started = false
  private var onSnapshot: (suspend (PhoneSnapshotItem) -> Unit)? = null

  val state: StateFlow<PhoneLinkState> = mutableState.asStateFlow()

  private val capabilityListener = CapabilityClient.OnCapabilityChangedListener { scope.launch { check() } }

  private val dataListener =
    DataClient.OnDataChangedListener { events ->
      val items =
        events.filter { it.type == DataEvent.TYPE_CHANGED && it.dataItem.uri.path == SNAPSHOT_PATH }.map { it.dataItem.freeze() }
      events.release()
      scope.launch {
        for (item in items) {
          val read = runCatching { readItem(application, item) }.getOrNull() ?: continue
          onSnapshot?.invoke(read)
        }
      }
    }

  fun start(onSnapshot: suspend (PhoneSnapshotItem) -> Unit) {
    if (started) return
    started = true
    this.onSnapshot = onSnapshot
    runCatching { capabilities.addListener(capabilityListener, PHONE_CAPABILITY) }
    runCatching { data.addListener(dataListener, snapshotUri, DataClient.FILTER_LITERAL) }
  }

  suspend fun check(): PhoneLinkState {
    val reachable =
      runCatching {
        capabilities.getCapability(PHONE_CAPABILITY, CapabilityClient.FILTER_REACHABLE).await().nodes.isNotEmpty()
      }.getOrDefault(false)
    val next = PhoneLinkState(activated = true, reachable = reachable)
    mutableState.value = next
    return next
  }

  suspend fun latestSnapshot(): PhoneSnapshotItem? =
    runCatching {
      val buffer = data.getDataItems(snapshotUri, DataClient.FILTER_LITERAL).await()
      val items =
        try {
          buffer.map { it.freeze() }
        } finally {
          buffer.release()
        }
      items.mapNotNull { runCatching { readItem(application, it) }.getOrNull() }.maxByOrNull { it.ts }
    }.getOrNull()

  private suspend fun phoneNode(): Node? {
    val nodes = capabilities.getCapability(PHONE_CAPABILITY, CapabilityClient.FILTER_REACHABLE).await().nodes
    return nodes.firstOrNull { it.isNearby } ?: nodes.firstOrNull()
  }

  suspend fun exchange(command: WatchCommand, timeoutMs: Long, failed: WatchResult, timeout: WatchResult): WatchResult {
    if (!mutableState.value.activated) return failed
    val reply =
      withTimeoutOrNull(timeoutMs) {
        runCatching {
          val node = phoneNode() ?: return@runCatching null
          messages.sendRequest(node.id, COMMAND_PATH, command.json().toByteArray(Charsets.UTF_8)).await()
        }.getOrNull()
      } ?: return timeout
    return WatchResult.decode(reply) ?: failed
  }
}
