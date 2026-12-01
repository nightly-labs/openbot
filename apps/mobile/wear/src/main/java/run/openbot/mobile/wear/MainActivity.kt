package run.openbot.mobile.wear

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import run.openbot.mobile.wear.data.WatchStore
import run.openbot.mobile.wear.ui.WearApp

class MainActivity : ComponentActivity() {
  private val store: WatchStore by lazy { WatchStore.get(this) }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    store.open(intent)
    setContent { WearApp(store) }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    store.open(intent)
  }

  override fun onStart() {
    super.onStart()
    store.start()
  }

  override fun onStop() {
    store.stop()
    super.onStop()
  }
}
