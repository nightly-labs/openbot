package run.openbot.mobile.notifications

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class LiveUpdateReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      LiveUpdates.ACTION_STALE -> {
        val kind = intent.getStringExtra(LiveUpdates.EXTRA_KIND) ?: return
        LiveUpdates.markStale(context, kind)
      }
      LiveUpdates.ACTION_VOICE_CALL -> {
        val command = intent.getStringExtra(LiveUpdates.EXTRA_COMMAND) ?: return
        val callId = intent.getStringExtra(LiveUpdates.EXTRA_CALL_ID) ?: return
        if (command != "mute" && command != "unmute" && command != "end") return
        val receive = LiveUpdates.voiceCallCommands
        if (receive == null) LiveUpdates.endVoiceCall(context) else receive(command, callId)
      }
    }
  }
}
