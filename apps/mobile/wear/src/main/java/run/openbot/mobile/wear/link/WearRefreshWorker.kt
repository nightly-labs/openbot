package run.openbot.mobile.wear.link

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

class WearRefreshWorker(context: Context, parameters: WorkerParameters) : CoroutineWorker(context, parameters) {
  companion object {
    const val NAME = "run.openbot.mobile.watch.refresh"
    const val INTERVAL_MINUTES = 15L

    fun schedule(context: Context) {
      val request =
        PeriodicWorkRequestBuilder<WearRefreshWorker>(INTERVAL_MINUTES, TimeUnit.MINUTES)
          .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
          .build()
      runCatching {
        WorkManager.getInstance(context.applicationContext)
          .enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.KEEP, request)
      }
    }

    fun cancel(context: Context) {
      runCatching { WorkManager.getInstance(context.applicationContext).cancelUniqueWork(NAME) }
    }
  }

  override suspend fun doWork(): Result {
    WearRefresh.run(applicationContext, onlyWhenStale = false)
    return Result.success()
  }
}
