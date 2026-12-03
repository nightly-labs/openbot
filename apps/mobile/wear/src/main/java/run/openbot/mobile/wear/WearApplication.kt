package run.openbot.mobile.wear

import android.app.Application
import run.openbot.mobile.wear.core.WatchAvatarFiles
import run.openbot.mobile.wear.core.WatchKeychain
import run.openbot.mobile.wear.core.WearHaptics
import run.openbot.mobile.wear.data.WearPreferences
import run.openbot.mobile.wear.surface.WearSurfaces

class WearApplication : Application() {
  override fun onCreate() {
    super.onCreate()
    WearPreferences.install(this)
    WatchKeychain.install(this)
    WatchAvatarFiles.install(this)
    WearHaptics.install(this)
    WearSurfaces.install(this)
  }
}
