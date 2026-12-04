import ExpoModulesCore

private let commandEvent = "onCarPlayCommand"
private let stateEvent = "onCarPlayState"
private let speechEvent = "onCarPlaySpeech"

public class CarPlayModule: Module {
  public func definition() -> ModuleDefinition {
    Name("OpenBotCarPlay")

    Events(commandEvent, stateEvent, speechEvent)

    Function("connected") { () -> Bool in
      CarPlayLink.shared.connected
    }

    Function("update") { (snapshot: String) in
      Task { @MainActor in
        CarPlayHost.shared.update(snapshotText: snapshot)
      }
    }

    Function("show") { (screen: String?) in
      Task { @MainActor in
        CarPlayHost.shared.show(screenText: screen)
      }
    }

    Function("alert") { (alert: String) in
      Task { @MainActor in
        CarPlayHost.shared.alert(text: alert)
      }
    }

    Function("speak") { (token: String, text: String, language: String) in
      Task { @MainActor in
        CarPlaySpeech.shared.speak(token: token, text: text, language: language)
      }
    }

    Function("stopSpeaking") {
      Task { @MainActor in
        CarPlaySpeech.shared.stop()
      }
    }

    OnStartObserving { [weak self] in
      Task { @MainActor in
        CarPlayHost.shared.listen(
          commands: { command in
            self?.sendEvent(commandEvent, ["command": command])
          },
          state: { connected in
            self?.sendEvent(stateEvent, ["connected": connected])
          }
        )
        CarPlaySpeech.shared.listen { token, done in
          self?.sendEvent(speechEvent, ["token": token, "done": done])
        }
      }
    }

    OnStopObserving {
      Task { @MainActor in
        CarPlayHost.shared.listen(commands: nil, state: nil)
        CarPlaySpeech.shared.listen(nil)
      }
    }
  }
}
