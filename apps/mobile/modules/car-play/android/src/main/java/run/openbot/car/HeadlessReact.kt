package run.openbot.car

import android.content.Context
import android.os.Handler
import android.os.Looper
import com.facebook.react.ReactApplication
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.interfaces.fabric.ReactSurface
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.facebook.react.jstasks.HeadlessJsTaskEventListener
import java.lang.ref.WeakReference

private const val MAIN_COMPONENT = "main"
internal const val CAR_SESSION_TASK = "OpenBotCarSession"

internal object HeadlessReact {
  private val main = Handler(Looper.getMainLooper())
  private var surface: ReactSurface? = null
  private var activities = 0
  private var car = false
  private var appContext: Context? = null
  private var jsContext: WeakReference<ReactContext>? = null
  private var task: Pair<WeakReference<ReactContext>, Int>? = null

  fun carConnected(context: Context) {
    main.post {
      car = true
      appContext = context.applicationContext
      if (activities == 0) startSurface()
      startTask()
    }
  }

  fun carDisconnected() {
    main.post {
      car = false
      stopSurface()
    }
  }

  fun activityCreated(context: Context) {
    main.post {
      appContext = context.applicationContext
      activities += 1
      stopSurface()
    }
  }

  fun activityDestroyed() {
    main.post {
      activities = maxOf(0, activities - 1)
      if (activities == 0 && car) startSurface()
    }
  }

  fun jsReady(context: ReactContext) {
    main.post {
      jsContext = WeakReference(context)
      startTask()
    }
  }

  private fun startSurface() {
    if (surface != null) return
    val context = appContext ?: return
    val host = (context as? ReactApplication)?.reactHost ?: return
    val created = host.createSurface(context, MAIN_COMPONENT, null)
    created.start()
    surface = created
  }

  private fun stopSurface() {
    val current = surface ?: return
    surface = null
    current.stop()
  }

  private fun startTask() {
    if (!car) return
    val context = jsContext?.get() ?: return
    if (task?.first?.get() === context) return
    val tasks = HeadlessJsTaskContext.getInstance(context)
    val id = try {
      tasks.startTask(HeadlessJsTaskConfig(CAR_SESSION_TASK, Arguments.createMap(), 0, true))
    } catch (error: RuntimeException) {
      return
    }
    task = WeakReference(context) to id
    tasks.addTaskEventListener(object : HeadlessJsTaskEventListener {
      override fun onHeadlessJsTaskStart(taskId: Int) = Unit

      override fun onHeadlessJsTaskFinish(taskId: Int) {
        main.post {
          if (task?.second == taskId) task = null
          tasks.removeTaskEventListener(this)
        }
      }
    })
  }
}
