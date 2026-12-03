package run.openbot.car

import android.app.Activity
import android.content.Context
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

class CarPlayPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context?): List<ReactActivityLifecycleListener> =
    listOf(
      object : ReactActivityLifecycleListener {
        override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
          HeadlessReact.activityCreated(activity)
        }

        override fun onDestroy(activity: Activity) {
          HeadlessReact.activityDestroyed()
        }
      },
    )
}
