package run.openbot.watch

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.TaskCompletionSource
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.Asset
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import java.util.UUID

object WatchLink {
  const val COMMAND_PATH = "/openbot/watch/command"
  const val WEAR_CAPABILITY = "openbot_wear_app"
  private const val SNAPSHOT_PATH = "/openbot/watch/snapshot"
  private const val PAYLOAD_KEY = "payload"
  private const val TIME_KEY = "ts"
  private const val COMMAND_LIMIT = 8_000
  private const val COMMAND_BYTE_LIMIT = COMMAND_LIMIT * 4
  private const val LISTEN_LIMIT_MS = 6_000L
  private const val REPLY_LIMIT_MS = 24_000L
  private const val FAILED_REPLY = """{"ok":false,"error":"failed","message":""}"""
  private const val ASLEEP_REPLY = """{"ok":false,"error":"asleep","message":""}"""
  private const val TIMEOUT_REPLY = """{"ok":false,"error":"timeout","message":""}"""
  private const val TAG = "OpenBotWatch"

  private data class LinkState(
    val supported: Boolean,
    val paired: Boolean,
    val installed: Boolean,
    val reachable: Boolean,
  ) {
    fun toMap(): Map<String, Boolean> =
      mapOf("supported" to supported, "paired" to paired, "installed" to installed, "reachable" to reachable)
  }

  private class Pending(val reply: TaskCompletionSource<ByteArray>, val command: String, var delivered: Boolean)

  private val lock = Any()
  private val main = Handler(Looper.getMainLooper())
  private var context: Context? = null
  private var supported: Boolean? = null
  private var owner: Any? = null
  private var deliver: ((id: String, command: String) -> Unit)? = null
  private var stateListener: (() -> Unit)? = null
  private val pending = mutableMapOf<String, Pending>()
  private var queuedPayload: String? = null
  private var current = LinkState(supported = false, paired = false, installed = false, reachable = false)

  fun isSupported(context: Context): Boolean {
    synchronized(lock) { supported?.let { return it } }
    val available = GoogleApiAvailability.getInstance()
      .isGooglePlayServicesAvailable(context.applicationContext) == ConnectionResult.SUCCESS
    synchronized(lock) { supported = available }
    return available
  }

  fun activate(context: Context) {
    val application = context.applicationContext
    val first = synchronized(lock) {
      val unset = this.context == null
      if (unset) this.context = application
      unset
    }
    if (!first || !isSupported(application)) return
    synchronized(lock) { current = current.copy(supported = true) }
    Wearable.getCapabilityClient(application)
      .addListener({ refresh() }, WEAR_CAPABILITY)
      .addOnFailureListener { Log.w(TAG, "The watch listener did not start", it) }
    refresh()
  }

  fun state(): Map<String, Boolean> = synchronized(lock) { current }.toMap()

  fun listen(owner: Any, commands: (id: String, command: String) -> Unit, state: () -> Unit) {
    val waiting = synchronized(lock) {
      this.owner = owner
      deliver = commands
      stateListener = state
      pending.filterValues { !it.delivered }.onEach { it.value.delivered = true }.map { it.key to it.value.command }
    }
    for ((id, command) in waiting) commands(id, command)
  }

  fun stopListening(owner: Any) {
    synchronized(lock) {
      if (this.owner !== owner) return
      this.owner = null
      deliver = null
      stateListener = null
    }
  }

  fun update(payload: String) {
    synchronized(lock) { queuedPayload = payload }
    flushPayload()
  }

  fun respond(id: String, result: String) {
    finish(id, result)
  }

  fun refresh() {
    val context = synchronized(lock) { context } ?: return
    if (!isSupported(context)) return
    val nodes = Wearable.getNodeClient(context).connectedNodes
    val capabilities = Wearable.getCapabilityClient(context)
    val all = capabilities.getCapability(WEAR_CAPABILITY, CapabilityClient.FILTER_ALL)
    val reachable = capabilities.getCapability(WEAR_CAPABILITY, CapabilityClient.FILTER_REACHABLE)
    Tasks.whenAllComplete(nodes, all, reachable).addOnCompleteListener {
      val installed = all.valueOrNull()?.nodes?.isNotEmpty() == true
      publish(
        LinkState(
          supported = true,
          paired = installed || nodes.valueOrNull()?.isNotEmpty() == true,
          installed = installed,
          reachable = reachable.valueOrNull()?.nodes?.isNotEmpty() == true,
        ),
      )
    }
  }

  fun receive(context: Context, path: String, request: ByteArray): Task<ByteArray> {
    activate(context)
    if (path != COMMAND_PATH || request.size > COMMAND_BYTE_LIMIT) return Tasks.forResult(FAILED_REPLY.toByteArray())
    val command = request.toString(Charsets.UTF_8)
    if (command.codePointCount(0, command.length) > COMMAND_LIMIT) return Tasks.forResult(FAILED_REPLY.toByteArray())
    val id = UUID.randomUUID().toString()
    val reply = TaskCompletionSource<ByteArray>()
    val listener = synchronized(lock) {
      pending[id] = Pending(reply, command, delivered = deliver != null)
      deliver
    }
    if (listener == null) main.postDelayed({ finishIfUnheard(id) }, LISTEN_LIMIT_MS)
    main.postDelayed({ finish(id, TIMEOUT_REPLY) }, REPLY_LIMIT_MS)
    listener?.invoke(id, command)
    return reply.task
  }

  private fun publish(next: LinkState) {
    val listener = synchronized(lock) {
      current = next
      stateListener
    }
    flushPayload()
    listener?.invoke()
  }

  private fun flushPayload() {
    val (context, payload) = synchronized(lock) {
      if (!current.installed) return
      Pair(context ?: return, queuedPayload ?: return)
    }
    val request = PutDataMapRequest.create(SNAPSHOT_PATH).apply {
      dataMap.putAsset(PAYLOAD_KEY, Asset.createFromBytes(payload.toByteArray(Charsets.UTF_8)))
      dataMap.putLong(TIME_KEY, System.currentTimeMillis())
    }.asPutDataRequest().setUrgent()
    Wearable.getDataClient(context).putDataItem(request)
      .addOnSuccessListener {
        synchronized(lock) { if (queuedPayload == payload) queuedPayload = null }
      }
      .addOnFailureListener { Log.w(TAG, "The snapshot did not go to the watch", it) }
  }

  private fun finishIfUnheard(id: String) {
    val unheard = synchronized(lock) { pending[id]?.delivered == false }
    if (unheard) finish(id, ASLEEP_REPLY)
  }

  private fun finish(id: String, result: String) {
    val entry = synchronized(lock) { pending.remove(id) } ?: return
    entry.reply.trySetResult(result.toByteArray(Charsets.UTF_8))
  }

  private fun <T> Task<T>.valueOrNull(): T? = if (isSuccessful) result else null
}
