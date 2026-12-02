package run.openbot.mobile.wear.data

import run.openbot.mobile.wear.core.AgentKey
import run.openbot.mobile.wear.core.WatchAgent
import run.openbot.mobile.wear.core.WatchChannel
import run.openbot.mobile.wear.core.WatchLockedSnapshot
import run.openbot.mobile.wear.core.WatchReadySnapshot
import run.openbot.mobile.wear.core.WatchSnapshot
import run.openbot.mobile.wear.core.WatchText

sealed interface WatchPhase {
  data object Starting : WatchPhase

  data object FirstRun : WatchPhase

  data object Offline : WatchPhase

  data class Locked(val snapshot: WatchLockedSnapshot) : WatchPhase

  data class Ready(val snapshot: WatchReadySnapshot) : WatchPhase
}

data class WatchFeedback(val id: Long, val text: String, val success: Boolean, val color: String? = null)

data class WatchState(
  val snapshot: WatchSnapshot? = null,
  val activated: Boolean = false,
  val reachable: Boolean = false,
  val phoneNeedsUnlock: Boolean = false,
  val lastFreshMs: Long? = null,
  val busy: Boolean = false,
  val refreshError: String? = null,
  val feedback: WatchFeedback? = null,
  val avatarRevision: Int = 0,
  val clockMs: Long = System.currentTimeMillis(),
  val directActive: Boolean = false,
  val credentialsExpireAtMs: Double? = null,
  val themed: Boolean = true,
  val chosenServerId: String = "",
) {
  companion object {
    const val FRESHNESS_MS = 90_000L
  }

  val phase: WatchPhase
    get() =
      when (val snapshot = snapshot) {
        null ->
          when {
            !activated -> WatchPhase.Starting
            reachable -> WatchPhase.FirstRun
            else -> WatchPhase.Offline
          }
        is WatchSnapshot.Ready -> WatchPhase.Ready(snapshot.snapshot)
        is WatchSnapshot.Locked -> WatchPhase.Locked(snapshot.snapshot)
        is WatchSnapshot.SignedOut -> WatchPhase.FirstRun
      }

  val text: WatchText get() = WatchText.of(snapshot)

  val ready: WatchReadySnapshot? get() = (snapshot as? WatchSnapshot.Ready)?.snapshot

  val hasUsableCredentials: Boolean
    get() = credentialsExpireAtMs?.let { it > System.currentTimeMillis() } ?: false

  val connected: Boolean get() = reachable || directActive

  val fresh: Boolean
    get() {
      val lastFresh = lastFreshMs ?: return false
      return connected && clockMs - lastFresh <= FRESHNESS_MS
    }

  val canAct: Boolean get() = (activated || hasUsableCredentials) && !busy && snapshot is WatchSnapshot.Ready

  val updatedAtMs: Double?
    get() =
      when (val snapshot = snapshot) {
        is WatchSnapshot.Ready -> snapshot.snapshot.generatedAt
        is WatchSnapshot.Locked -> snapshot.snapshot.generatedAt
        else -> null
      }

  val showsAge: Boolean get() = !fresh && updatedAtMs != null

  val serversOffline: Boolean
    get() {
      val ready = ready ?: return false
      return !ready.live && ready.paused != true
    }

  val showsConnectionNote: Boolean get() = serversOffline || showsAge

  val live: Boolean get() = ready?.live ?: false

  val language: String get() = ready?.language ?: java.util.Locale.getDefault().toLanguageTag()

  fun agent(key: AgentKey): WatchAgent? = ready?.agents?.firstOrNull { it.key == key }

  fun channel(key: AgentKey): WatchChannel? = ready?.channels?.firstOrNull { it.key == key }
}
