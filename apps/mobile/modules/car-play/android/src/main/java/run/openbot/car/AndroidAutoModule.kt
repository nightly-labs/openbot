package run.openbot.car

import com.facebook.react.bridge.ReactContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val COMMAND_EVENT = "onCarPlayCommand"
private const val STATE_EVENT = "onCarPlayState"
private const val SPEECH_EVENT = "onCarPlaySpeech"

class AndroidAutoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("OpenBotAndroidAuto")

    Events(COMMAND_EVENT, STATE_EVENT, SPEECH_EVENT)

    Function("connected") {
      CarHost.connected
    }

    Function("ready") {
      (appContext.reactContext as? ReactContext)?.let(HeadlessReact::jsReady)
    }

    Function("update") { snapshot: String ->
      CarHost.update(snapshot)
    }

    Function("show") { screen: String? ->
      CarHost.show(screen)
    }

    Function("alert") { alert: String ->
      CarHost.alert(alert)
    }

    Function("speak") { token: String, text: String, language: String ->
      val context = appContext.reactContext
      if (context == null) {
        sendEvent(SPEECH_EVENT, mapOf("token" to token, "done" to false))
      } else {
        CarSpeech.speak(context, token, text, language)
      }
    }

    Function("stopSpeaking") {
      CarSpeech.stop()
    }

    OnStartObserving {
      CarHost.listen(
        commands = { command -> sendEvent(COMMAND_EVENT, mapOf("command" to command)) },
        state = { connected -> sendEvent(STATE_EVENT, mapOf("connected" to connected)) },
      )
      CarSpeech.listen { token, done -> sendEvent(SPEECH_EVENT, mapOf("token" to token, "done" to done)) }
    }

    OnStopObserving {
      CarHost.listen(null, null)
      CarSpeech.listen(null)
    }

    OnDestroy {
      CarHost.listen(null, null)
      CarSpeech.listen(null)
    }
  }
}
