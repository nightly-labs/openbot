package run.openbot.mobile.notifications

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import expo.modules.backgroundtask.BackgroundTaskConsumer
import expo.modules.backgroundtask.BackgroundTaskScheduler
import expo.modules.interfaces.taskManager.TaskServiceProviderHelper

object HostPushRefresh {
  private const val GAP_MS = 20_000L

  @Volatile
  var enabled = false

  private val handler = Handler(Looper.getMainLooper())
  private var lastStart = 0L
  private var waiting = false

  fun received(context: Context) {
    if (!enabled) return
    val app = context.applicationContext
    handler.post { request(app) }
  }

  private fun request(context: Context) {
    if (waiting) return
    val wait = lastStart + GAP_MS - SystemClock.elapsedRealtime()
    if (wait <= 0) {
      start(context)
      return
    }
    waiting = true
    handler.postDelayed({
      waiting = false
      start(context)
    }, wait)
  }

  private fun start(context: Context) {
    if (!enabled || BackgroundTaskScheduler.inForeground) return
    lastStart = SystemClock.elapsedRealtime()
    val service = TaskServiceProviderHelper.getTaskServiceImpl(context) ?: return
    service.getTaskConsumers(context.packageName)
      .filterIsInstance<BackgroundTaskConsumer>()
      .forEach { consumer -> runCatching { consumer.executeTask { } } }
  }
}
