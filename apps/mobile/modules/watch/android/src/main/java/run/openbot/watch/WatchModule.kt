package run.openbot.watch

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val COMMAND_EVENT = "onWatchCommand"
private const val STATE_EVENT = "onWatchState"

class WatchModule : Module() {
  private val context
    get() = appContext.reactContext?.applicationContext

  override fun definition() = ModuleDefinition {
    Name("OpenBotWatch")

    Events(COMMAND_EVENT, STATE_EVENT)

    Constant("supported") {
      context?.let(WatchLink::isSupported) ?: false
    }

    Function("state") {
      WatchLink.state()
    }

    Function("updateContext") { payload: String ->
      WatchLink.update(payload)
    }

    Function("respond") { id: String, result: String ->
      WatchLink.respond(id, result)
    }

    OnCreate {
      context?.let(WatchLink::activate)
    }

    OnStartObserving {
      context?.let(WatchLink::activate)
      WatchLink.listen(
        this@WatchModule,
        commands = { id, command -> sendEvent(COMMAND_EVENT, mapOf("id" to id, "command" to command)) },
        state = { sendEvent(STATE_EVENT, WatchLink.state()) },
      )
    }

    OnStopObserving {
      WatchLink.stopListening(this@WatchModule)
    }

    OnActivityEntersForeground {
      WatchLink.refresh()
    }

    OnDestroy {
      WatchLink.stopListening(this@WatchModule)
    }
  }
}
