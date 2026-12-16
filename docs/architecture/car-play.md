# CarPlay and Android Auto app

The iPhone app has a CarPlay scene in the voice-based conversational category
(`com.apple.developer.carplay-voice-based-conversation`, iOS 26.4 and later). The car shows system
templates only; the app gives their data. The design is direction B of the car prototype: a tab bar
with Agents, Channels and Workflows, and a voice screen for each task. The Android app has the same design in
Android Auto; see [Android Auto](#android-auto).

## Parts

| Part | File | Job |
| --- | --- | --- |
| Config plugin | `apps/mobile/plugins/with-car-play.js` | Adds the CarPlay scene to `UIApplicationSceneManifest`, the entitlement, and the headless React start to the generated `SceneDelegate.swift`. |
| Native module | `apps/mobile/modules/car-play/ios/` | `CarPlaySceneDelegate` (the scene), `CarPlayHost` (the templates), `CarPlaySpeech` (read-outs with `AVSpeechSynthesizer`), `CarPlayModule` (the Expo bridge). |
| Link | `apps/mobile/src/features/car-play/car-play-native.ts` | Sends the tabs and the voice screen as JSON, receives the commands of the car. |
| Data | `apps/mobile/src/features/car-play/model/car-snapshot.ts` | Builds the tabs from the watch snapshot builder (`buildWatchSnapshot`) and the workflow list. |
| Screens | `apps/mobile/src/features/car-play/model/car-screens.ts` | The states and buttons of the voice screen for a call, a request, a channel and a workflow. |
| Flows | `apps/mobile/src/features/car-play/car-play-sync.tsx` | Runs the commands. Mounted next to `WatchSync`, only while CarPlay is connected. |

## Start without the phone screen

CarPlay can start the app while the phone is locked and no phone scene exists. The Expo scene
delegate starts React Native only when the phone scene connects. So `CarPlaySceneDelegate` calls
`OpenBotHeadlessReact.start()`, which the plugin adds to `SceneDelegate.swift`. It makes the React
Native root view without a window and keeps it. When the phone scene connects later, the patched
`SceneDelegate` puts that root view in its window instead of starting a second one.

While CarPlay is connected, the server connections stay active, as they do for a voice call. When
CarPlay connects before the phone screen, the app loads the settings (also the voice settings) at once
if the protected data is readable, as it does for a voice shortcut.

## Flows

- **Server**: the car shows the agents, channels and workflows of the current server of the phone
  (`activeServer`) only. With two or more servers, the first row of Agents opens the server list;
  a tap there selects the server on the phone too (`selectServer`). Channels and Workflows show
  the server name as the section header.
- **Talk**: a row of Agents starts the global voice call (`beginVoiceCall`) with the phone voice.
  The car needs "Only my voice in the car" (Settings > Voice > CarPlay, `carOnlyMyVoice`): a second
  voice profile, recorded with the car microphone while CarPlay is connected, and the speaker model.
  The car microphone hears the user differently from the iPhone microphone, so the iPhone profile
  rejects the user there; without a voice check, the car microphone hears the reply from the car
  speakers and takes it as the user's turn. Until the user turns it on, the car shows an alert and
  starts no call. While CarPlay is connected, a voice conversation uses the car profile
  (`useCarVoiceProfile`); without CarPlay it uses the iPhone profile, as before. GPT live voice does
  not use this voice check, so the car does not use GPT live. When a call with that agent runs
  already, the car shows it and does not start it again. The voice screen follows the call phase.
  End, Back and a CarPlay disconnect end the call.
- **Needs you**: the request is read aloud. Allow is on only after the whole request was read and
  only when the request is whole (the watch rule). A question shows its answers in an action sheet.
  A request that the car cannot do (a secret, the browser) is read as such and stays in Needs you.
- **Channels**: the last new message is read aloud, the channel is marked read, and a phone voice
  call in the channel takes the reply, with the same "Only my voice in the car" rule.
- **Workflows**: Start runs the workflow (`startWorkflowRun`); the app checks the run every
  3 seconds and says when it is done, failed or waits for an approval.

A read-out and a voice call cannot share the audio session. Before a read-out, the app ends the
voice call that runs. When a voice call starts during a read-out, the read-out stops, and
`CarPlaySpeech` releases the audio session only while it still has the playback category.

A voice screen (`CPVoiceControlTemplate`) has at most 5 states. Each state has its own action buttons,
set before the template is pushed: the car copies the states when it shows the template, so a later
change of the buttons does not show. A change of the buttons pushes a new template. The app activates a
state only after the push completes, and activates it again when the car ignored a fast change.

The car screen never shows the text of a message or of an answer (CarPlay guidelines). It shows
names, counts and states. The prototype and the rules are in the `prototype-car` skill.

## Data on the phone

The plush pictures of the shown agents are drawn into `Caches/car-pictures` (240 px). Sign-out deletes
them. The car gets no other copy of data: the tabs come from the data that the phone already has.

## Checks

The Swift files without Expo imports type-check with
`xcrun --sdk iphoneos swiftc -typecheck -target arm64-apple-ios16.4 CarPlayModels.swift CarPlayHost.swift CarPlaySpeech.swift CarPlaySceneDelegate.swift CarPlayLink.swift`
in `apps/mobile/modules/car-play/ios`. Test on a device or in the CarPlay Simulator with a development
build.

## Android Auto

The Android app has a `CarAppService` (`OpenBotCarAppService`) in the templated messaging category
(`androidx.car.app.category.MESSAGING`, Car API level 7, Car App Library 1.7.0). Google marks this
category experimental: Google Play permits it only on internal and closed testing tracks, and Android
Auto shows the app on other phones only when its developer settings allow unknown sources. The Kotlin
code is in `apps/mobile/modules/car-play/android` (Expo module `OpenBotAndroidAuto`), and the same
JavaScript as CarPlay gives the data: `car-play-native.ts` picks the native module by platform.

| Part | Template |
| --- | --- |
| Home | `TabTemplate` with Agents, Channels and Workflows (`ListTemplate` in each tab) |
| Server list | `ListTemplate` |
| Voice screen (call, request, channel, workflow) | `MessageTemplate`: the title is the agent, the channel or the workflow, the icon is the plush picture of the state, and the buttons are the buttons of the active state (at most 2) |
| Answers of a question | `ListTemplate` |
| Alert | `CarToast` |

Android Auto counts a new task step when the title or the message of a `MessageTemplate` changes
(at most 5 steps). So `CarScreen` has a `title` and a `message` that stay the same during a voice
call ("Voice conversation"); the plush picture and the buttons show the phase.

- **Start without the phone screen**: when Android Auto connects and no activity runs,
  `HeadlessReact` starts a React Native surface without a window (`ReactHost.createSurface`). An
  activity that opens stops that surface and shows its own; when the last activity closes while the
  car is connected, the surface starts again. Android stops JavaScript timers while no activity runs,
  so the app runs the headless task `OpenBotCarSession` while the car is connected; JavaScript ends it
  when the car disconnects. Known limit: the change from one surface to the other unmounts the car
  session, so a car flow or voice conversation that runs then ends, and the car goes back to Home.
  This occurs only when the car started the app with no activity and the user then opens or closes
  the phone app.
- **Microphone**: the speech module reads the car microphone through `CarAudioRecord`
  (`run.openbot.speech.CarMicrophone`) while the car is connected. The voice conversation does not set
  the call audio mode then, so the reply plays in the car speakers, and the car counts as foreground
  for the voice call (`useCallForeground`). Without a car the phone path does not change.
- **Read-outs**: `CarSpeech` uses the Android `TextToSpeech` with transient audio focus.
- **Voice check**: the same rule as CarPlay: a voice call starts only with "Only my voice in the car"
  (Settings > Voice > Android Auto), recorded with the car microphone.

Test with the Desktop Head Unit (DHU) and a development build, or in a car with the Android Auto
developer settings.

