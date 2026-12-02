package run.openbot.mobile.wear.link

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull
import run.openbot.mobile.wear.data.WatchStore

class WearMessagingService : FirebaseMessagingService() {
  companion object {
    const val REFRESH_KIND = "watch-refresh"
    const val KIND_KEY = "openbot"
    const val PUSH_LIMIT_MS = 9_000L
  }

  override fun onNewToken(token: String) {
    WearPushRegistry.save(token)
    runBlocking { withTimeoutOrNull(PUSH_LIMIT_MS) { WatchStore.get(applicationContext).registerPushNow() } }
  }

  override fun onMessageReceived(message: RemoteMessage) {
    if (message.data[KIND_KEY] != REFRESH_KIND) return
    runBlocking { withTimeoutOrNull(PUSH_LIMIT_MS) { WearRefresh.run(applicationContext, onlyWhenStale = true) } }
  }
}
