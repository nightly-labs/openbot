package run.openbot.mobile.wear.data

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import java.net.URI
import java.util.UUID
import java.util.concurrent.atomic.AtomicLong
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject
import run.openbot.mobile.wear.core.AgentKey
import run.openbot.mobile.wear.core.TextKey
import run.openbot.mobile.wear.core.WatchAgent
import run.openbot.mobile.wear.core.WatchAvatarFiles
import run.openbot.mobile.wear.core.WatchChannel
import run.openbot.mobile.wear.core.WatchColors
import run.openbot.mobile.wear.core.WatchCommand
import run.openbot.mobile.wear.core.WatchDirect
import run.openbot.mobile.wear.core.WatchDirectCredentials
import run.openbot.mobile.wear.core.WatchDirectFailure
import run.openbot.mobile.wear.core.WatchDirectServer
import run.openbot.mobile.wear.core.WatchErrorCode
import run.openbot.mobile.wear.core.WatchKeychain
import run.openbot.mobile.wear.core.WatchMerge
import run.openbot.mobile.wear.core.WatchReadySnapshot
import run.openbot.mobile.wear.core.WatchResult
import run.openbot.mobile.wear.core.WatchServer
import run.openbot.mobile.wear.core.WatchSnapshot
import run.openbot.mobile.wear.core.WatchText
import run.openbot.mobile.wear.core.WearHaptic
import run.openbot.mobile.wear.core.WearHaptics
import run.openbot.mobile.wear.link.PhoneLink
import run.openbot.mobile.wear.link.PhoneLinkState
import run.openbot.mobile.wear.link.PhoneSnapshotItem
import run.openbot.mobile.wear.link.WearPushRegistry
import run.openbot.mobile.wear.link.WearRefreshWorker
import run.openbot.mobile.wear.surface.WearSurfaces

class WatchStore private constructor(context: Context) {
  companion object {
    const val REFRESH_INTERVAL_MS = 15_000L
    const val DIRECT_REFRESH_INTERVAL_MS = 5_000L
    const val TICK_MS = 5_000L
    const val ANSWER_TIMEOUT_MS = 25_000L
    const val OFFLINE_GRACE_MS = 4_000L
    const val AVATAR_BATCH = WatchMerge.AGENT_LIMIT
    const val AVATAR_LOAD_LIMIT_MS = 10_000L
    const val PAIR_MARGIN_MS = 7L * 24 * 60 * 60 * 1000
    const val PAIR_RETRY_MS = 60L * 60 * 1000
    const val PAIR_FAILURE_RETRY_MS = 30_000L
    const val SUCCESS_FEEDBACK_MS = 2_000L
    const val FAILURE_FEEDBACK_MS = 4_000L
    const val SERVER_KEY = "openbot.watch.server"
    const val THEME_KEY = "openbot.watch.theme"
    private const val PHONE_TEXT_KEY = "openbot.watch.phone.text"

    @SuppressLint("StaticFieldLeak")
    @Volatile
    private var instance: WatchStore? = null

    fun get(context: Context): WatchStore =
      instance ?: synchronized(this) { instance ?: WatchStore(context.applicationContext).also { instance = it } }

    fun newMessageId(): String = UUID.randomUUID().toString()
  }

  private enum class Origin {
    Phone,
    Merged,
  }

  private val application = context.applicationContext
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
  private val link = PhoneLink(application)
  private val direct = WatchDirect()
  private val feedbackIds = AtomicLong()
  private val mutableState: MutableStateFlow<WatchState>
  private var credentials: WatchDirectCredentials? = null
  private var nextPairAttemptMs = 0L
  private var refreshing = false
  private var pushJob: Job? = null
  private var feedbackJob: Job? = null
  private var offlineJob: Job? = null
  private var activeJob: Job? = null
  private val pictures = mutableMapOf<String, Bitmap>()
  private val pictureTints = mutableMapOf<String, Int?>()
  private var phoneText: Map<String, String> = loadPhoneText()
  private val hostTooLong = mutableMapOf<String, String>()

  val state: StateFlow<WatchState>
  val phase: StateFlow<WatchPhase>
  val focus = MutableStateFlow<AgentKey?>(null)

  init {
    val preferences = WearPreferences.preferences
    val cached = WearPreferences.string(WidgetSource.SNAPSHOT_KEY)?.let(WatchSnapshot::decode)
    val snapshot = if (cached is WatchSnapshot.SignedOut) null else cached
    credentials = if (snapshot == null) null else WatchKeychain.credentials()
    mutableState =
      MutableStateFlow(
        WatchState(
          snapshot = snapshot,
          credentialsExpireAtMs = credentials?.expiresAt,
          themed = preferences.getBoolean(THEME_KEY, true),
          chosenServerId = preferences.getString(SERVER_KEY, null) ?: "",
        ),
      )
    state = mutableState.asStateFlow()
    phase = mutableState.map { it.phase }.distinctUntilChanged().stateIn(scope, SharingStarted.Eagerly, mutableState.value.phase)
    link.start { item -> applyJson(item.json, fresh = true, origin = Origin.Phone) }
    scope.launch { link.state.collect { linkStateChanged(it) } }
    scope.launch { activate() }
    scope.launch {
      WearPushRegistry.loadToken(application)
      registerPush()
    }
  }

  private val current: WatchState get() = mutableState.value

  val text: WatchText get() = current.text

  private val readySnapshot: WatchReadySnapshot? get() = current.ready

  private val usableCredentials: WatchDirectCredentials?
    get() = credentials?.takeIf { it.usable() }

  private fun directServer(serverId: String): WatchDirectServer? = usableCredentials?.servers?.firstOrNull { it.serverId == serverId }

  private suspend fun activate() {
    link.latestSnapshot()?.let { applyJson(it.json, fresh = false, origin = Origin.Phone) }
    link.check()
  }

  private fun linkStateChanged(next: PhoneLinkState) {
    if (!next.activated) return
    if (!current.activated) mutableState.update { it.copy(activated = true) }
    linkChanged(next.reachable)
    if (next.reachable) scope.launch { refresh() }
  }

  suspend fun receivePhoneSnapshot(item: PhoneSnapshotItem, live: Boolean) {
    withContext(Dispatchers.Main.immediate) { applyJson(item.json, fresh = live, origin = Origin.Phone) }
  }

  fun start() {
    if (activeJob?.isActive == true) return
    activeJob =
      scope.launch {
        scheduleBackgroundRefresh()
        var lastRefresh = 0L
        while (isActive) {
          link.check()
          val now = System.currentTimeMillis()
          mutableState.update { it.copy(clockMs = now) }
          if (now - lastRefresh >= currentRefreshInterval) {
            lastRefresh = now
            scope.launch { refresh() }
          }
          delay(TICK_MS)
        }
      }
  }

  fun stop() {
    activeJob?.cancel()
    activeJob = null
    WearSurfaces.flush()
  }

  private val currentRefreshInterval: Long
    get() = if (usableCredentials?.servers?.isNotEmpty() == true) DIRECT_REFRESH_INTERVAL_MS else REFRESH_INTERVAL_MS

  fun setThemed(themed: Boolean) {
    WearPreferences.preferences.edit().putBoolean(THEME_KEY, themed).apply()
    mutableState.update { it.copy(themed = themed) }
  }

  fun chooseServer(serverId: String) {
    WearPreferences.putString(SERVER_KEY, serverId)
    mutableState.update { it.copy(chosenServerId = serverId) }
    refreshComplication()
  }

  fun dismissFeedback() {
    feedbackJob?.cancel()
    mutableState.update { it.copy(feedback = null) }
  }

  fun open(intent: Intent?) {
    WearSurfaces.agentOf(intent)?.let { focus.value = it }
  }

  fun open(agent: AgentKey) {
    focus.value = agent
  }

  suspend fun refresh() {
    withContext(Dispatchers.Main.immediate) { refresh(phoneAllowed = true) }
  }

  fun refreshNow() {
    scope.launch { refresh() }
  }

  suspend fun backgroundRefresh() {
    withContext(Dispatchers.Main.immediate) {
      try {
        if (usableCredentials != null && current.snapshot != null) refresh(phoneAllowed = false)
      } finally {
        WearSurfaces.flush()
        scheduleBackgroundRefresh()
      }
    }
  }

  fun scheduleBackgroundRefresh() {
    if (usableCredentials == null) return
    WearRefreshWorker.schedule(application)
  }

  private suspend fun refresh(phoneAllowed: Boolean) {
    val phoneReady = phoneAllowed && current.activated
    if (refreshing || !(phoneReady || usableCredentials != null)) return
    refreshing = true
    try {
      if (phoneReady) pairIfNeeded()
      val result = refreshEverywhere(phoneReady)
      val error =
        when {
          result.ok -> null
          result.error == WatchErrorCode.Timeout -> text(TextKey.error(WatchErrorCode.Timeout))
          else -> result.message ?: text(TextKey.error(result.error ?: WatchErrorCode.Failed))
        }
      mutableState.update { it.copy(refreshError = error) }
      if (result.ok) {
        markFresh()
        loadMissingAvatars(phoneReady)
      }
      registerPush()
    } finally {
      refreshing = false
    }
  }

  private suspend fun pairIfNeeded() {
    val now = System.currentTimeMillis()
    if (!current.reachable || now < nextPairAttemptMs) return
    val usable = usableCredentials
    if (usable != null && usable.expiresAt - now > PAIR_MARGIN_MS) return
    nextPairAttemptMs = now + PAIR_RETRY_MS
    val publicKey =
      withContext(Dispatchers.IO) { runCatching { WatchKeychain.signingKey().publicKey }.getOrNull() }
    val result =
      if (publicKey == null) failedResult() else exchange(WatchCommand.Pair(publicKey))
    val next = result.direct
    if (!result.ok) {
      nextPairAttemptMs = System.currentTimeMillis() + PAIR_FAILURE_RETRY_MS
    } else if (next != null && isHttps(next.authUrl)) {
      useCredentials(next)
    }
    result.snapshot?.let { applyJson(it, fresh = result.ok, origin = Origin.Phone) }
  }

  private fun isHttps(url: String): Boolean = runCatching { URI(url).scheme == "https" }.getOrDefault(false)

  private suspend fun useCredentials(next: WatchDirectCredentials?) {
    credentials = next
    if (next != null) {
      withContext(Dispatchers.IO) { WatchKeychain.save(next) }
      mutableState.update { it.copy(credentialsExpireAtMs = next.expiresAt) }
    } else {
      withContext(Dispatchers.IO) { WatchKeychain.removeCredentials() }
      mutableState.update { it.copy(directActive = false, credentialsExpireAtMs = null) }
    }
    direct.reset()
    scheduleBackgroundRefresh()
  }

  private suspend fun runDirect(command: WatchCommand, server: WatchDirectServer): WatchResult? {
    val credentials = usableCredentials ?: return null
    return try {
      val result = direct.run(command, server, credentials)
      mutableState.update { it.copy(directActive = true) }
      result
    } catch (_: WatchDirectFailure.SessionEnded) {
      if (this.credentials?.watchSessionId == credentials.watchSessionId) {
        nextPairAttemptMs = 0
        useCredentials(null)
      }
      null
    } catch (_: WatchDirectFailure) {
      null
    }
  }

  private suspend fun refreshEverywhere(phoneAllowed: Boolean): WatchResult {
    val credentials = usableCredentials
    if (credentials == null || credentials.servers.isEmpty()) {
      if (!phoneAllowed) return WatchResult(ok = false, error = WatchErrorCode.Offline)
      val result = exchange(WatchCommand.Refresh(null))
      result.snapshot?.let { applyJson(it, fresh = result.ok, origin = Origin.Phone) }
      return result
    }
    val previous = readySnapshot
    val language = previous?.language
    val order = previous?.servers?.map { it.id } ?: credentials.servers.map { it.serverId }
    val reachableServers = credentials.servers.filter { previous == null || it.serverId in order }
    val needsPhoneNow = phoneAllowed && order.any { id -> reachableServers.none { it.serverId == id } }
    val parts = mutableMapOf<String, WatchReadySnapshot>()
    var phoneResult: WatchResult? = null
    coroutineScope {
      val phoneEarly = async { if (needsPhoneNow) exchange(WatchCommand.Refresh(null)) else null }
      val results =
        reachableServers
          .map { server -> async { server.serverId to runDirect(WatchCommand.Refresh(language), server) } }
          .awaitAll()
      for ((serverId, result) in results) {
        if (result == null || !result.ok) continue
        val ready = (result.snapshot?.let(WatchSnapshot::decode) as? WatchSnapshot.Ready)?.snapshot ?: continue
        parts[serverId] = ready
      }
      phoneResult = phoneEarly.await()
    }
    rememberHostText(parts)
    val failed = reachableServers.any { it.serverId !in parts }
    if (phoneResult == null && failed && phoneAllowed) phoneResult = exchange(WatchCommand.Refresh(null))
    var phone: WatchReadySnapshot? = null
    val phoneJson = phoneResult?.snapshot
    val decoded = phoneJson?.let(WatchSnapshot::decode)
    if (phoneJson != null && decoded != null) {
      if (decoded is WatchSnapshot.Ready) {
        phone = decoded.snapshot
        learnPhoneText(decoded.snapshot.text)
        learnDirectServers(decoded.snapshot)
      } else {
        applyJson(phoneJson, fresh = phoneResult?.ok ?: false, origin = Origin.Phone)
        return phoneResult ?: WatchResult(ok = false, error = WatchErrorCode.Failed)
      }
    }
    if (parts.isEmpty()) {
      mutableState.update { it.copy(directActive = false) }
      val result = phoneResult
      if (phone != null && result != null) apply(WatchSnapshot.Ready(phone), fresh = result.ok, origin = Origin.Phone)
      return result ?: WatchResult(ok = false, error = WatchErrorCode.Offline)
    }
    val merged =
      WatchMerge.merge(parts, phone, previous, WatchAvatarFiles::has, phoneText) ?: return WatchResult(ok = false, error = WatchErrorCode.Failed)
    apply(WatchSnapshot.Ready(merged), fresh = true, origin = Origin.Merged)
    return WatchResult(ok = true)
  }

  private fun rememberHostText(parts: Map<String, WatchReadySnapshot>) {
    for ((serverId, part) in parts) part.text[TextKey.APPROVAL_TOO_LONG]?.let { hostTooLong[serverId] = it }
  }

  private fun learnPhoneText(text: Map<String, String>) {
    val values = TextKey.phoneValues(text)
    if (values.isEmpty() || values == phoneText.filterKeys { it in values }) return
    phoneText = phoneText + values
    WearPreferences.putString(PHONE_TEXT_KEY, JSONObject(phoneText).toString())
  }

  private fun loadPhoneText(): Map<String, String> =
    try {
      WearPreferences.string(PHONE_TEXT_KEY)?.let { text ->
        val json = JSONObject(text)
        json.keys().asSequence().associateWith { json.getString(it) }
      } ?: emptyMap()
    } catch (_: JSONException) {
      emptyMap()
    }

  private fun learnDirectServers(ready: WatchReadySnapshot) {
    val next = credentials ?: return
    val servers = mutableListOf<WatchDirectServer>()
    for (server in ready.servers) {
      val known = next.servers.firstOrNull { it.serverId == server.id }
      val watchKey = server.watchKey
      if (watchKey != null) {
        servers.add(WatchDirectServer(server.id, known?.hostId ?: server.id, watchKey))
      } else if (known != null) {
        servers.add(known)
      }
    }
    if (servers == next.servers) return
    val updated = next.copy(servers = servers)
    credentials = updated
    WatchKeychain.save(updated)
  }

  private fun applyHostResult(result: WatchResult, serverId: String) {
    val ready = (result.snapshot?.let(WatchSnapshot::decode) as? WatchSnapshot.Ready)?.snapshot ?: return
    rememberHostText(mapOf(serverId to ready))
    val merged = WatchMerge.merge(mapOf(serverId to ready), null, readySnapshot, WatchAvatarFiles::has, phoneText) ?: return
    apply(WatchSnapshot.Ready(merged), fresh = true, origin = Origin.Merged)
  }

  private suspend fun route(command: WatchCommand): Pair<WatchResult, Boolean> {
    if (command is WatchCommand.Open) return exchange(command) to false
    val serverId = command.serverId
    val server = serverId?.let(::directServer)
    if (serverId != null && server != null) {
      val result = runDirect(command, server)
      if (result != null) {
        applyHostResult(result, serverId)
        return result to true
      }
    }
    val result = exchange(command)
    result.snapshot?.let { applyJson(it, fresh = true, origin = Origin.Phone) }
    return result to false
  }

  suspend fun markRead(agent: WatchAgent) {
    if ((agent.unread ?: 0) <= 0) return
    withContext(Dispatchers.Main.immediate) { if (current.canAct) route(WatchCommand.Read(agent.serverId, agent.id)) }
  }

  suspend fun markRead(channel: WatchChannel) {
    if ((channel.unread ?: 0) <= 0) return
    withContext(Dispatchers.Main.immediate) {
      if (current.canAct) route(WatchCommand.ReadChannel(channel.serverId, channel.id))
    }
  }

  suspend fun approve(agent: WatchAgent, requestId: String): Boolean =
    perform(WatchCommand.Approve(agent.serverId, agent.id, requestId), text(TextKey.DONE_ALLOWED))

  suspend fun deny(agent: WatchAgent, requestId: String): Boolean =
    perform(WatchCommand.Deny(agent.serverId, agent.id, requestId), text(TextKey.DONE_DENIED))

  suspend fun answer(agent: WatchAgent, requestId: String, answers: Map<String, List<String>>): Boolean =
    perform(WatchCommand.Answer(agent.serverId, agent.id, requestId, answers), text(TextKey.DONE_ANSWERED))

  suspend fun send(agent: WatchAgent, text: String, messageId: String): Boolean =
    perform(WatchCommand.Send(agent.serverId, agent.id, text, messageId), this.text(TextKey.DONE_SENT, mapOf("name" to agent.name)))

  suspend fun stopTurn(agent: WatchAgent, turnId: String): Boolean =
    perform(WatchCommand.Stop(agent.serverId, agent.id, turnId), text(TextKey.DONE_STOPPED))

  suspend fun openOnPhone(agent: WatchAgent): Boolean =
    perform(WatchCommand.Open(agent.serverId, agent.id), text(TextKey.DONE_ON_PHONE))

  suspend fun sendChannel(channel: WatchChannel, text: String, messageId: String): Boolean =
    perform(
      WatchCommand.SendChannel(channel.serverId, channel.id, text, messageId),
      this.text(TextKey.DONE_SENT, mapOf("name" to channel.name)),
    )

  suspend fun perform(command: WatchCommand, done: String): Boolean =
    withContext(Dispatchers.Main.immediate) {
      if (!current.canAct) return@withContext false
      mutableState.update { it.copy(busy = true) }
      WearHaptics.play(WearHaptic.Click)
      val (result, fromHost) =
        try {
          route(command)
        } finally {
          mutableState.update { it.copy(busy = false) }
        }
      if (result.ok) {
        markFresh()
        WearHaptics.play(WearHaptic.Success)
        val color = command.agentKey?.let(current::agent)?.color ?: command.channelKey?.let(current::channel)?.color
        show(WatchFeedback(feedbackIds.incrementAndGet(), done, success = true, color = color))
      } else {
        WearHaptics.play(WearHaptic.Failure)
        show(WatchFeedback(feedbackIds.incrementAndGet(), failureMessage(result, fromHost), success = false))
      }
      result.ok
    }

  private fun failureMessage(result: WatchResult, fromHost: Boolean): String {
    val message = result.message?.takeIf { it.isNotEmpty() } ?: return text(TextKey.error(result.error ?: WatchErrorCode.Failed))
    if (fromHost && result.error == WatchErrorCode.Failed && message in hostTooLong.values) {
      text.optional(TextKey.APPROVAL_TOO_LONG)?.let { return it }
    }
    return message
  }

  private fun show(next: WatchFeedback) {
    mutableState.update { it.copy(feedback = next) }
    feedbackJob?.cancel()
    feedbackJob =
      scope.launch {
        delay(if (next.success) SUCCESS_FEEDBACK_MS else FAILURE_FEEDBACK_MS)
        mutableState.update { if (it.feedback?.id == next.id) it.copy(feedback = null) else it }
      }
  }

  private fun linkChanged(reachable: Boolean) {
    offlineJob?.cancel()
    offlineJob = null
    if (reachable) {
      mutableState.update { it.copy(reachable = true) }
      return
    }
    if (!current.reachable) return
    offlineJob =
      scope.launch {
        delay(OFFLINE_GRACE_MS)
        mutableState.update { it.copy(reachable = false, lastFreshMs = null) }
      }
  }

  private fun markFresh() {
    val now = System.currentTimeMillis()
    mutableState.update { it.copy(lastFreshMs = now, clockMs = now) }
  }

  private fun failedResult(): WatchResult =
    WatchResult(ok = false, error = WatchErrorCode.Failed, message = text(TextKey.error(WatchErrorCode.Failed)))

  private suspend fun exchange(command: WatchCommand): WatchResult {
    val timeout = WatchResult(ok = false, error = WatchErrorCode.Timeout, message = text(TextKey.error(WatchErrorCode.Timeout)))
    return link.exchange(command, ANSWER_TIMEOUT_MS, failedResult(), timeout)
  }

  private fun applyJson(json: String, fresh: Boolean, origin: Origin) {
    val next = WatchSnapshot.decode(json) ?: return
    apply(next, json, fresh, origin)
  }

  private fun apply(next: WatchSnapshot, fresh: Boolean, origin: Origin) {
    apply(next, next.json(), fresh, origin)
  }

  private fun apply(next: WatchSnapshot, json: String, fresh: Boolean, origin: Origin) {
    if (next is WatchSnapshot.SignedOut) {
      removeEverything()
      mutableState.update { it.copy(snapshot = null, lastFreshMs = null) }
      return
    }
    val snapshot = current.snapshot
    if (snapshot != null && next.generatedAt < snapshot.generatedAt) return
    when (next) {
      is WatchSnapshot.SignedOut -> return
      is WatchSnapshot.Locked -> {
        if (origin == Origin.Phone) learnPhoneText(next.snapshot.text)
        WatchAvatarFiles.remove(emptySet())
        pictures.clear()
        pictureTints.clear()
        ComplicationData.write(ComplicationData.Locked)
      }
      is WatchSnapshot.Ready -> {
        val ready = next.snapshot
        if (origin == Origin.Phone) {
          learnPhoneText(ready.text)
          forgetCredentials(ready.account)
          learnDirectServers(ready)
        }
        val kept = (ready.agents.flatMap { it.pictureNames } + ready.servers.mapNotNull { it.picture }).toSet()
        WatchAvatarFiles.remove(kept)
        pictures.keys.retainAll(kept)
        pictureTints.keys.retainAll(kept)
        ComplicationData.update(ready, readySnapshot, current.chosenServerId, fresh)
      }
    }
    WearPreferences.putString(WidgetSource.SNAPSHOT_KEY, json)
    mutableState.update { it.copy(snapshot = next) }
    if (fresh) markFresh()
  }

  private fun forgetCredentials(account: String?) {
    val credentials = credentials
    if (account == null || credentials == null || credentials.account == account) return
    this.credentials = null
    WatchKeychain.removeCredentials()
    mutableState.update { it.copy(directActive = false, credentialsExpireAtMs = null) }
    nextPairAttemptMs = 0
    scope.launch { direct.reset() }
  }

  private fun removeEverything() {
    WatchKeychain.removeAll()
    credentials = null
    nextPairAttemptMs = 0
    scope.launch { direct.reset() }
    WearPreferences.remove(WidgetSource.SNAPSHOT_KEY, SERVER_KEY, PHONE_TEXT_KEY)
    phoneText = emptyMap()
    hostTooLong.clear()
    WatchAvatarFiles.removeAll()
    pictures.clear()
    pictureTints.clear()
    mutableState.update {
      it.copy(
        directActive = false,
        credentialsExpireAtMs = null,
        chosenServerId = "",
        avatarRevision = it.avatarRevision + 1,
      )
    }
    pushJob?.cancel()
    pushJob = null
    WearPushRegistry.forget()
    WearRefreshWorker.cancel(application)
    ComplicationData.remove()
  }

  private val missingAvatars: List<String>
    get() {
      val ready = readySnapshot ?: return emptyList()
      val ordered =
        ready.agents.mapNotNull { it.avatar } +
          ready.agents.flatMap { listOfNotNull(it.faces?.waiting, it.faces?.working) } +
          ready.servers.mapNotNull { it.picture }
      val seen = mutableSetOf<String>()
      return ordered.filter { WatchAvatarFiles.file(it) != null && !WatchAvatarFiles.has(it) && seen.add(it) }
    }

  private suspend fun loadMissingAvatars(phoneAllowed: Boolean) {
    val names = missingAvatars
    val ready = readySnapshot
    if (names.isEmpty() || ready == null) return
    val deadline = System.currentTimeMillis() + AVATAR_LOAD_LIMIT_MS
    val byServer = linkedMapOf<String, MutableList<String>>()
    for (name in names) {
      for (serverId in ready.agents.filter { name in it.pictureNames }.map { it.serverId }.toSet()) {
        byServer.getOrPut(serverId) { mutableListOf() }.add(name)
      }
    }
    val remaining = names.toMutableSet()
    for ((serverId, serverNames) in byServer) {
      val server = directServer(serverId) ?: continue
      val saved =
        loadAvatars(serverNames.filter { it in remaining }, deadline) { batch ->
          val result = runDirect(WatchCommand.Avatars(batch), server)
          if (result != null && result.ok) result.avatars else null
        }
      remaining.removeAll(saved)
    }
    if (!phoneAllowed) return
    loadAvatars(names.filter { it in remaining }, deadline) { batch ->
      val result = exchange(WatchCommand.Avatars(batch))
      if (result.ok) result.avatars else null
    }
  }

  private suspend fun loadAvatars(
    names: List<String>,
    deadline: Long,
    request: suspend (List<String>) -> Map<String, String>?,
  ): Set<String> {
    val pending = names.toMutableList()
    val saved = mutableSetOf<String>()
    while (pending.isNotEmpty() && System.currentTimeMillis() < deadline) {
      val batch = pending.take(AVATAR_BATCH)
      val avatars = request(batch) ?: break
      val arrived = saveAvatars(avatars, batch.toSet()) ?: break
      saved.addAll(arrived)
      val done = if (arrived.isEmpty()) batch.toSet() else arrived
      pending.removeAll { it in done }
    }
    return saved
  }

  private suspend fun saveAvatars(avatars: Map<String, String>, wanted: Set<String>): Set<String>? {
    if (current.snapshot !is WatchSnapshot.Ready || WatchAvatarFiles.folder == null) return null
    val saved =
      withContext(Dispatchers.IO) {
        avatars
          .filter { (name, _) -> name in wanted }
          .mapNotNull { (name, base64) ->
            val bytes = runCatching { Base64.decode(base64, Base64.DEFAULT) }.getOrNull() ?: return@mapNotNull null
            if (WatchAvatarFiles.write(name, bytes)) name else null
          }
          .toSet()
      }
    if (saved.isNotEmpty()) pictureArrived()
    return saved
  }

  private fun pictureArrived() {
    if (current.snapshot is WatchSnapshot.Locked) {
      WatchAvatarFiles.remove(emptySet())
      return
    }
    pictures.clear()
    pictureTints.clear()
    mutableState.update { it.copy(avatarRevision = it.avatarRevision + 1) }
    refreshComplication()
  }

  fun picture(agent: WatchAgent): Bitmap? {
    agent.face?.let(::picture)?.let { return it }
    return agent.avatar?.let(::picture)
  }

  fun picture(server: WatchServer): Bitmap? = server.picture?.let(::picture)

  fun picture(name: String): Bitmap? {
    pictures[name]?.let { return it }
    val file = WatchAvatarFiles.file(name)?.takeIf { it.isFile } ?: return null
    val bitmap = BitmapFactory.decodeFile(file.path) ?: return null
    pictures[name] = bitmap
    return bitmap
  }

  fun tint(server: WatchServer, accent: String): Int = pictureTint(server) ?: WatchColors.serverTint(server, accent)

  private fun pictureTint(server: WatchServer): Int? {
    val name = server.picture ?: return null
    val bitmap = picture(name) ?: return null
    if (pictureTints.containsKey(name)) return pictureTints[name]
    val found = WatchColors.dominantColor(bitmap)
    pictureTints[name] = found
    return found
  }

  private fun registerPush(): Job? {
    pushJob?.takeIf { it.isActive }?.let { return it }
    val credentials = usableCredentials ?: return null
    return scope.launch { WearPushRegistry.register(credentials, direct) }.also { pushJob = it }
  }

  suspend fun registerPushNow() {
    withContext(Dispatchers.Main.immediate) { registerPush() }?.join()
  }

  fun refreshComplication() {
    readySnapshot?.let { ComplicationData.update(it, null, current.chosenServerId, fresh = false) }
  }
}
