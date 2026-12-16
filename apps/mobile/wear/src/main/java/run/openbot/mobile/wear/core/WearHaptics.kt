package run.openbot.mobile.wear.core

import android.content.Context
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.os.Build

enum class WearHaptic {
  Click,
  Success,
  Failure,
}

object WearHaptics {
  @Volatile private var vibrator: Vibrator? = null

  fun install(context: Context) {
    if (vibrator != null) return
    val application = context.applicationContext
    vibrator =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        application.getSystemService(VibratorManager::class.java)?.defaultVibrator
      } else {
        application.getSystemService(Vibrator::class.java)
      }
  }

  fun play(haptic: WearHaptic) {
    val vibrator = vibrator?.takeIf { it.hasVibrator() } ?: return
    val effect =
      when (haptic) {
        WearHaptic.Click -> VibrationEffect.EFFECT_TICK
        WearHaptic.Success -> VibrationEffect.EFFECT_CLICK
        WearHaptic.Failure -> VibrationEffect.EFFECT_DOUBLE_CLICK
      }
    runCatching { vibrator.vibrate(VibrationEffect.createPredefined(effect)) }
  }
}
