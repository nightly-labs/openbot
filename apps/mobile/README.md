# OpenBot Mobile

React Native app built with Expo SDK 58, Expo Router, TypeScript 7, Biome, and Bun. The app uses Expo Continuous Native Generation, so native `ios/` and `android/` directories are intentionally not committed.

## Requirements

- Node.js 24 or newer (the repository pins 24 in `.nvmrc`)
- Bun 1.4.2 (the version in the root `packageManager`)
- Expo Go for device testing, including the WebRTC server connection

## Development

The repository uses Bun’s hoisted linker so native Expo modules resolve to one installation.
React Native Skia 2.14 needs no install step. CocoaPods copies its prebuilt libraries from the
`react-native-skia-apple-*` packages, and Gradle reads them from `react-native-skia-android`.

EAS profiles pin Bun 1.4.2 to match the root `packageManager`. Use the same Bun version
locally: dependency paths and package patch metadata affect the runtime fingerprint.
After switching from the isolated linker to the hoisted linker, move the old
`apps/mobile/node_modules` directory out of the app and run `bun install --frozen-lockfile`
from the repository root. A normal install can retain old workspace symlinks and cause
the local fingerprint to differ from the clean EAS installation.

Expo 58.1.2 is patched in `patches/expo@58.1.2.patch` so a DOM component ignores a props
message that it sends before Android mounts its web view, or after Android removes it. Android
rejects these calls, and the rejection shows as a console error. The DOM component asks for the
props again when it is ready.

expo-splash-screen 58.0.15 is patched in `patches/expo-splash-screen@58.0.15.patch` so Android 12
and 13 get no splash exit animation listener. With the listener, the platform hides the starting
window on the first draw, and the app crashes when that window is already gone. Gradle links the
prebuilt AAR of an Expo module and ignores a patch to its Kotlin source, so
`expo.autolinking.android.buildFromSource` in `package.json` builds `expo-splash-screen` from source.
A patch to the native code of another Expo module needs the same entry. iOS also links precompiled
Expo modules by default, so a patch to Expo Swift code needs `expo.autolinking.ios.buildFromSource`.

@react-native-masked-view/masked-view 0.3.2 is patched in
`patches/@react-native-masked-view%2Fmasked-view@0.3.2.patch` to change only its TypeScript types. They
extend `NativeMethods`, which React Native 0.87 removed from its types, so `MaskedView` was not a
valid JSX component. Remove the patch when a release fixes the types.

react-native-screens 4.31.0 is patched in `patches/react-native-screens@4.31.0.patch` so the full
screen swipe back of a chat waits for a gesture handler pan in the top screen to fail. The swipe back
starts anywhere in the chat, and a swipe to the right on a message bubble still replies. Without
the patch, no rule sets which of the two recognizers gets the swipe. Remove the patch when a
release sets this failure requirement.
The same patch tells UIKit to check the allowed orientations when the phone stays upright during
a screen change. This lets the user open the agent browser in portrait and then turn the phone.
Remove this part when the library refreshes the allowed orientations even if the current
orientation is already allowed.

The patch also sets `prefersEdgeAttachedInCompactHeight` on iPhone form sheets that allow
landscape. This keeps the browser tabs and help sheets attached to the bottom when the phone
turns sideways. Remove this part when the native stack exposes this UIKit option.

If a row or pinned avatar is tapped during the native return transition, the app retains that
tap until the list is focused and `transitionEnd` fires. It then invokes the original Link
handler once, without a fixed delay.
Focus is read from the route's live `isFocused()` state; nested navigators do not always emit
an initial `focus` event, so a first tap must not depend on receiving one.

Keyboard Controller 1.22.7 is the version that Expo SDK 58 pins for Expo Go. Custom development clients and
standalone apps must be rebuilt after adding this native dependency; a JavaScript reload alone
cannot add it to an existing binary. All channels use the fingerprint runtime policy, so these
updates cannot target older app-version `1.0.0` binaries without Keyboard Controller. Build and
distribute a binary with the new fingerprint before publishing compatible OTA updates. See
[over-the-air updates](#over-the-air-updates).

Run commands from the repository root:

```bash
bun run mobile
bun run mobile:ios
bun run mobile:android
```

Choose an iOS command:

| Repository root | `apps/mobile` | Integration |
| --- | --- | --- |
| `bun mobile:ios` | `bun ios` | No RocketSim installation required |
| `bun mobile:ios:rocketsim` | `bun ios:rocketsim` | Start RocketSim and enable Connect |

Both commands apply the iOS config plugins without clearing the native directory,
then build and launch the app with Expo. Expo arguments such as `--device` and
`--port` pass through. The RocketSim command requires the app in `/Applications`
or `~/Applications`, or `ROCKETSIM_APP_PATH` set to its `.app` directory. If it is
missing, the command stops with setup instructions. The standard command does not
look for RocketSim, even if `ROCKETSIM_APP_PATH` or the old `OPENBOT_ROCKETSIM`
variable is set.

The iOS scheme embeds the Apple Watch app, so `xcodebuild` also needs the watchOS simulator runtime
of the same Xcode SDK. Without it, the build stops after the pods with exit code 70 and
"watchOS <version> must be installed". Before a build, check `xcrun simctl runtime list`, and install
a missing runtime in Xcode > Settings > Components.

A build for an iPhone signs all targets with the Apple team of `ios.appleTeamId` in `app.json`, so
Expo does not ask for a team. To build with a different team, change that value on your computer and
do not commit it: the app config is in the runtime version.

The iOS commands keep the Xcode build in `ios/DerivedData`, not in
`~/Library/Developer/Xcode/DerivedData`, so removing a worktree removes its build. Do not remove
`ios/build`: CocoaPods writes codegen output there. When that output is missing, `bun mobile:ios`
installs the pods again. Metro keeps its file map cache in `.expo/metro-file-map` of the worktree.

`bun mobile:android` also applies the config plugins without clearing `android/`, then runs
`expo run:android`. Three local settings make a build in a new worktree faster:

- A release variant builds native code only for the ABIs of the connected devices and running
  emulators, not for all four. Pass `--all-arch` to build every ABI.
- The local `android/gradle.properties` gets `org.gradle.caching=true`. Worktrees share Gradle task
  outputs in `~/.gradle/caches/build-cache-1`. The app config, fingerprint and EAS builds stay the
  same.
- `CCACHE_BASEDIR` and `CCACHE_NOHASHDIR` let ccache share C++ results between worktrees. Install
  ccache with `brew install ccache`. React Native uses it for the app CMake project when it is on
  `PATH`, and `CMAKE_C_COMPILER_LAUNCHER` and `CMAKE_CXX_COMPILER_LAUNCHER` add it to the CMake
  projects of the libraries, such as Reanimated, Worklets, Expo modules and Skia.

The first build in a new worktree also reuses the work of other worktrees through two shared caches
in `openbot-mobile-cache.noindex` of the common git directory (`git rev-parse --git-common-dir`), on
the disk of the main checkout. `OPENBOT_MOBILE_BUILD_CACHE=<directory>` puts them in another
directory; a relative path starts at the checkout root. `OPENBOT_MOBILE_BUILD_CACHE=off` turns them
off. You can remove the directory at any time.

- `metro/`: Metro transforms of all mobile commands (`metro-cache.js`). Each set of mobile
  dependencies in `bun.lock` and their patches has its own namespace, because the Metro cache key
  does not include the versions of the Babel plugins. Packages that only other workspaces or the dev
  dependencies of the app use are not in the namespace. When `bun.lock` or a patch is newer than the
  last `bun install` (`node_modules/.openbot-install-stamp`), Metro warns and does not use the shared
  cache. A namespace that no worktree used for 14 days is removed. A transform that contains the
  path of the checkout, such as a `use dom` component, stays in `.expo/metro-cache` of the worktree.
  The entries use the file store of `@expo/metro-config`, which writes each entry to a temporary file
  and renames it, so several Metro processes can use one namespace. The store is not a public export
  of Expo: when Expo moves it, Metro warns and does not use the shared cache. Uniwind replaces the
  Metro cache stores with one in the system temporary directory, so `metro.config.js` sets them
  again; EAS builds keep the store of Uniwind. React Native's build scripts and the early bundle of
  `expo run` clear the Metro cache before each release bundle; `bun mobile:ios` and
  `bun mobile:android` keep it. `bun mobile -- --clear` clears the namespace for all worktrees.
- `xcode/`: the Xcode compilation cache of `bun mobile:ios` (Swift, Objective-C and C++). Prefix
  mapping replaces the checkout path and its real path with `/^openbot` in the cache keys, in the
  debug info and in `__FILE__`. Only the `xcodebuild` build command (with `-destination`) gets these
  settings. Xcode removes old entries above 20 GB.

The local launcher enables RocketSim Connect in the local native project. The config plugin
loads it before React Native starts, only in Debug builds on the iOS Simulator.
It does not copy the framework into the app. Release builds and physical devices
cannot load it. A normal prebuild without the launcher removes the hook, as does
`bun ios`. Switching back to the standard command removes the previous Connect
hook before building. It does not close the RocketSim Mac app. The installed Debug
simulator app built with `ios:rocketsim` can also reconnect
when opened from its icon while RocketSim is running.

In RocketSim, select a camera source and allow camera access when macOS asks.
Allow local network access if requested. Camera and Network Monitor need Connect;
network speed control also needs RocketSim Pro and approval of the Network Extension
in RocketSim's Networking window. These OS approvals require user interaction.
Network Monitor does not establish that WebRTC DataChannel traffic is visible.
See [RocketSim Connect setup](https://www.rocketsim.app/docs/getting-started/setting-up-rocketsim-connect/).

Verified with RocketSim 16.4.6 (332), Expo SDK 57, and the iOS 26.5 iPhone 17 Pro
simulator: the app builds, starts Metro, and loads the Connect framework. Camera
startup then hit an uncaught exception inside RocketSim's `AVCaptureSession rs_stopRunning`:
`stopRunning may not be called between calls to beginConfiguration and commitConfiguration`.
Camera operation is therefore not verified with this combination. Use
`bun ios` if this occurs. The CLI also rejects network speed
control with `pro_required` when RocketSim Pro is unavailable.

For an Expo Go device outside the computer's trusted local network context, start Metro with a secure
tunnel:

```bash
bun run mobile -- --tunnel
```

The native connection and the hidden Expo DOM component use the same Team client. If the WebRTC
channels are still closed two seconds after Signal is ready, the client can also try the
[encrypted WebSocket relay](../../remote/README.md#team-relay). The host and Signal must support it.
The client starts authentication on the first available path. A new attempt can use WebRTC again.
Expo Go on Android does not include `@expo/dom-webview`, so there
the component uses `react-native-webview`. Native builds link that package for HTML pages
(`html-page-view.native.tsx`), and iOS also uses it for the PDF preview (`pdf-preview.ios.tsx`). An Android
build from before it was linked shows HTML pages with no scripts.

Remote connection recovery starts the first attempt immediately. The [Team client](../../docs/architecture/team-api.md)
sets the time between retries. The agent list shows `Reconnecting`
beside the server-list button in the header, with a smaller attempt counter and retry countdown below.
The status disappears once connected. Chat shows a compact, centered `Reconnecting · x/5 · m:ss`
above the composer, with the same animated digits and no banner. The composer and status float over
the message list on a transparent layer; bottom spacing keeps the last message clear of the controls.
The composer and status track interactive keyboard dismissal through `KeyboardStickyView`;
`KeyboardChatScrollView` uses the same native keyboard frames for message insets and scrolling.
There is no additional `KeyboardAvoidingView` or keyboard-event timer in the chat. The status disappears
after reconnecting. Countdown ticks are local UI
updates, not requests. Backgrounding suspends retries. Returning reuses the existing peer and reloads
workspace data silently. A healthy connection stays online and usable during this check; returning
does not show `Reconnecting` or disable sending. These reads use the existing WebRTC connection,
without creating an account session or ticket. The required compatibility read has a three-second deadline; a silent peer is closed
and its first replacement starts immediately. RTC disconnections keep their five-second recovery grace
period. A previous failed connection attempt keeps its retry deadline across app switches. A successful
connection resets the counter. Dead
WebRTC peers are discarded and authenticated again. Recovery reloads cached conversations as well
as agents and unread counts, including after an event-buffer reset. An interruption of Signal alone
can resume sooner while the authenticated WebRTC connection is still healthy, without a new ticket.

Chat links use a local link icon, with a smaller icon in thought-process text. Rendering links
or Markdown images does not contact their destinations; they open only on tap.

The Bloub loading overlay first renders a single idle pose. After commit, the animation provider
prepares one shared 30 fps sequence in idle batches of at most four frames. Hidden loaders and
reduced-motion mode do not start that work. Exit geometry is prepared the same way while holding
the current pose, then settles to idle before scaling down; unfinished preparation is cancelled
when no longer needed.

Working avatars also prepare their sequences in idle batches of at most four frames, sharing
both pending work and cached geometry across presentations. They hold the idle pose until ready;
leaving the screen or ending activity unsubscribes, cancelling preparation when no player needs it.
Returning to idle uses the same bounded scheduler and holds the displayed pose until ready;
resuming activity or unmounting cancels the pending return.

Streaming Markdown reveals words only for messages up to 2,000 characters. Longer responses
show incoming text directly, avoiding a full Markdown parse for every additional word reveal.

Structured question forms appear inline in mobile chat, including when reopening downloaded history.
They support option selection, multiple questions, skipping and cancellation. Custom answers are typed
in the main chat composer and sent to the current form question, rather than posted as chat messages. Responses
use the existing `/v1/prompts/respond` endpoint over the authenticated desktop connection; conversation
updates synchronize their resolution across devices. Offline forms are disabled, failed submissions
can be retried, and completed or expired forms cannot be submitted again. Private answers use a
secure input and are omitted from the local completion summary; unsent drafts stay in component memory.

When no agents have loaded and the selected server is connecting or offline, the agent list shows
`Waiting for connection`. The empty-server prompt appears only once the server is online; agents
already loaded remain visible during reconnection.

The phone keeps an encrypted copy of the agents, hidden agents, sections, latest chat pages,
channels with the latest 50 messages of each opened channel, capabilities and last drawer values (`drawer-snapshot.ts`) of each server (`workspace-cache.ts`),
and writes it when a server load ends and when the app goes to the background. Each server has two
files: a small one with the agents, sections, channel list, capabilities and drawer values, and one
with the chat and channel pages. Both files of one write have the same ID. At start the app reads
the small file of each server first and shows the agent list, then reads the page files. It does not
write a server while its page file is still being read. A copy in the older one-file format (from a
previous app version) is read once and replaced at the next write; an older app bundle then finds no
copy and loads from the host. It also keeps the
last server list of the account service. After a start, the servers of that list connect at once,
before the account service answers; a server whose key is not the key that the phone trusts waits
for the account service. Its list then replaces the copy: it removes a server that the account
left. A server shows its copy at once, and its first connection attempt is quiet for 5 seconds, as
a return to the app is. The first workspace reads go out with the compatibility read when the copy
has the capabilities. The UI does not mark the copy: a server that takes longer shows the usual
reconnect status and faded avatars. Its own reads then replace the copy. Sign-out, an expired
session and the removal of a server delete it.

The first connect of each server asks the account service for its logical session while the hidden
peer page loads (`remote-team-transport.tsx`). The account service gives the active session again, so
the peer then asks only for its ticket. After a return to the app, the other servers wait for the
selected server for up to 3 seconds. A failed attempt of the selected server, or its host that
Signal reports offline, ends this wait.

While a server is disconnected, its agent avatars and colored chat bubbles fade locally with the same
280 ms transition. Voice controls and suggested prompts are disabled until the server is online. The
chat input and attachments stay usable: a sent message goes to the phone's outbox and is drawn
lighter. One line under the last waiting message says `Sends when the server is online`, and touch
and hold on a waiting message opens the native context menu with Edit and Don't send. While the
history waits for the server, `Waiting for connection` shows under the reconnect status above the
composer; in the chat that status shows only the attempt and the countdown. The outbox is saved per account in the app's documents,
so it survives a restart. Each chat sends its messages one at a time and in order while its server is
online. An agent message carries a `clientMessageId` when the host advertises `message-client-id-v1`,
and a channel message uses the same id as its `operationId`, so a repeat after a lost reply stores
the message once. A message that the host refused shows `Not sent`, and its menu adds Retry; it holds
the later messages of its chat, which show `Waits for the message that was not sent`. A refused message writes its failure kind,
its file count and its size to the support log, without the error text, which can name a file. A message that the host may have stored is not repeated when
the host cannot drop a repeat, or 12 hours after its first attempt; it shows `Not confirmed` and tells
the user to touch and hold it, where its menu has Edit and Don't send. This
visual state is derived only in the mobile UI: it never changes the agent's synced avatar profile or
sends appearance updates over RTC.

Invitations pin the desktop public key before acceptance. Pins are stored in the device Keychain /
Keystore, scoped to the account service and user, and checked on later directory refreshes. Joining
installs the validated host immediately; a subsequent directory-refresh failure does not undo a
successful join or require reusing the one-use invitation.

After Mobile Connect has enabled publishing, restarting the development desktop restores its
WebRTC host as well as its local HTTP API. A local-only `online` status is not enough for mobile
connections. The separate development test client never auto-publishes.

Account validation and the server directory share the same refresh policy, with one controller per
endpoint and account. They refresh when 15 minutes have passed since the last successful response,
including on foreground return. Failed requests retry after one minute while foregrounded. Pending
requests are shared; an invalidation during a request causes one follow-up after success. Background
entry stops timers, and iOS system overlays do not restart them. Ordinary RTC failures do not reload
the directory. Session revocation and membership actions still refresh it. A stored session is shown
while startup validation runs; an invalid credential clears that login, while network failures retain it.

The app lock (Settings > App lock) uses a 4-digit PIN, the phone's biometrics with the phone
passcode as fallback (`expo-local-authentication`, Android strong biometrics only), or both. The
settings are in the after-first-unlock Keychain items, so a start in the background reads them and
starts locked. The PIN is stored as a salted PBKDF2-SHA256 hash, and the failed attempts are stored
before each check, both in when-unlocked, this-device-only items. A 4-digit PIN cannot resist a
person who reads the Keychain; the Keychain and the attempt limit protect it. After 4 failures each
attempt waits longer, and the 10th failure signs out. Every change in App lock asks the owner to
unlock first, unless the owner unlocked in the last 5 minutes. The local `modules/app-lock` native module
measures the time away with a clock that counts during sleep and ignores changes of the phone's time.
It reports a phone lock: iOS posts `protectedDataWillBecomeUnavailable` about 10 seconds after the lock,
and only with a passcode, so the module asks for the short background time while it waits for that
notification. Android reports `ACTION_SCREEN_OFF`. Android counts the app as away only when no activity
of the app is visible, so permission and biometric dialogs do not lock it. On Android 13 and later the
recent apps show a blank card. The lock screen draws in `FullWindowOverlay` on iOS and in a `Modal` on
Android, above sheets. Notification, Live Activity, quick action and share navigation waits until
the user unlocks. Expo Go does not have the module: it measures with the phone clock and cannot see a phone lock.

## Background refresh

While the user is signed in, the phone asks the system for a background refresh at most once every
15 minutes. The system decides when it runs. In a refresh, the workspace makes the server connections
active for at most 25 seconds. It waits until each server loads with its channels and open chats, or
stops at the retry cooldown, then saves the encrypted workspace copy and makes the connections
inactive again. The app stays "away" for the hosts, so they continue to send notifications, and a
chat on screen is not marked as read. A refresh sends no connection analytics.

- iOS uses `BGAppRefreshTask` with the identifier `run.openbot.mobile.refresh` (`UIBackgroundModes`
  `fetch` in `app.json`). The local `modules/background-refresh` module registers the task at launch
  and gives each run to JavaScript. iOS lists the app in Settings > General > Background App Refresh.
- Android uses `expo-background-task` (WorkManager). `package.json` excludes it, `expo-task-manager`
  and `unimodules-app-loader` from iOS autolinking, because that package schedules only an idle
  processing task on iOS.
- The server connections run in React components (and, on the fallback path, in a web view), so a
  refresh needs the React tree. When the system
  starts the app in the background with no window, React Native does not start (iOS) or no component
  mounts (Android). The run then ends with no network work, and the refresh stops until the user
  opens the app again.
- The support log shows `Background refresh: available` (or the iOS status), and for each run the
  number of servers that loaded, or why the run did nothing (`Background refresh skipped: ...`). On
  iOS, the device log (subsystem `run.openbot.mobile`, category `BackgroundRefresh`) shows when iOS
  started the task and when it ended.
- Test on a device. iOS has no background tasks in the Simulator. Attach Xcode to `OpenBot`, put
  the app in the background and pause it. Select a thread that is not the main thread
  (`thread select <n>`): on the main thread the command does not return. Then run
  `e -l objc -- @import Foundation`, `e -l objc -- @import BackgroundTasks` and
  `e -l objc -- (void)[[BGTaskScheduler sharedScheduler] performSelector:NSSelectorFromString(@"_simulateLaunchForTaskWithIdentifier:") withObject:@"run.openbot.mobile.refresh"]`,
  and continue. Wait before you open the app: a run with the app in the foreground does nothing.
  On Android, `adb shell cmd jobscheduler run -f run.openbot.mobile <job id>` starts the job.

## iOS shortcuts

The Shortcuts app of iOS 26 and later has four OpenBot shortcuts: List Agents, Send Message, Open
Agent and Talk to Agent. An older iOS has none: their cards need `SnippetIntent`.

The shortcuts run in native code, with no JavaScript of the app. iOS runs a shortcut in the
background, also when the app is not in memory. There the app has no window, React Native does not
start, and iOS suspends the app soon after the intent returns.

- The App Intents, their cards and the `AppShortcutsProvider` are Swift files in `plugins/shortcuts`.
  `plugins/with-shortcuts.js` adds them to the app target, because Xcode reads the shortcuts of an
  app from that target. iOS reads the names and the phrases of the shortcuts at build time, so they
  are English and not from the `@openbot/i18n` catalog. The text of the cards is from the catalog.
- The app writes `shortcuts.json` to the App Group
  (`src/features/shortcuts/model/shortcut-directory.ts`): the agents, the agent of Settings >
  Shortcuts, the app lock and the card text. Sign-out deletes it. The servers with their public
  keys and the agent pictures are the ones that the app writes for the share extension.
- Settings > Shortcuts shows the chosen agent and lists the shortcuts. A tap on the agent's picture
  opens the Agent page (`screens/shortcut-agent-picker-screen.tsx`): a search and the agents by
  server. A choice saves and goes back. When the save fails, the previous agent comes back and the
  page shows the error.
- List Agents reads that file. A tap on an agent opens its chat. The waveform button of an agent
  runs the hidden intent Talk with Agent, which starts a voice conversation with that agent as Talk
  to Agent does. The message button of an agent runs the hidden intent Message Agent: it asks for
  the text and sends it to that agent as Send Message does, and the app does not open.
- The waveform button of the "Ask your agent" Home Screen widget (`OpenBotAgentActions`) runs Talk
  with Agent for the agent of Settings > Shortcuts, so the app does not open. A widget button runs
  its intent in the widget extension, but iOS runs an `AudioRecordingIntent` or a
  `LiveActivityIntent` in the app when the app has an intent with the same name. So
  `plugins/with-widget-intents.js` adds a copy of Talk with Agent that does nothing
  (`plugins/widget-intents`) to the widget extension. The `expo-widgets` patch gives the `target` of
  a widget `Button` to the class `ExpoWidgetsIntentButtons` of that extension, which makes the intent
  button. Before iOS 26 the button is a link that opens the app and starts the call there. The other
  buttons of the widget open the chat and focus the composer, open the camera or the photos, or
  start dictation.
- Open Agent opens the app on the chat of the agent of Settings > Shortcuts. With no agent, it opens
  Settings > Shortcuts. It uses the same `ShortcutBridge` path as the card buttons.
- Talk to Agent starts a voice conversation with the agent of Settings > Shortcuts. The user can
  put it on the Action Button. The app does not open: only the Live Activity shows the
  conversation. The intents are `AudioRecordingIntent`s that run in the background only. They ask
  JavaScript through `ShortcutBridge.send` (`src/features/shortcuts/shortcut-voice-call.tsx`), which
  starts the call with the chosen recognition and reply voice, and answers when the microphone
  listens. GPT live voice is not used here: its session starts on the web view connection, which
  iOS pauses in the background. The call's server moves to the native transport, as for each call
  in the background.
- When iOS starts the app for an intent, it gives the app a window scene, so React Native starts.
  But the main thread waits until that first `perform` returns, so React Native cannot start
  before. After `perform`, an `AudioRecordingIntent` gives the app 3 seconds to start a Live
  Activity (a SessionKit session); with none, iOS suspends the app. So when no JavaScript listens,
  the intent starts the `VoiceCall` Live Activity itself (`plugins/shortcuts/ShortcutVoiceActivity.swift`,
  with the same `LiveActivityAttributes` shape as `expo-widgets`). It shows the agent's picture
  from the share extension folder. The intent also starts the microphone (`ShortcutMicrophoneHold`),
  so iOS keeps the app running as an app that records audio, gives the request to the app through
  `ShortcutBridge.open`, and returns. When JavaScript runs, it starts the call in the background and
  takes over that Live Activity: the voice call activity updates an activity that runs and does not
  start a second one. A start in the background reads the settings only in the foreground,
  because a locked phone cannot read them (`src/app/_layout.tsx`). Each voice shortcut request, on
  the open path and on the send path, reads them at once when the phone is unlocked
  (`protectedDataAvailable`). On a locked phone the call cannot start before the user opens the
  app. The server of a waiting shortcut call connects also in the background. The
  hold stops when the speech module opens its capture (notification
  `run.openbot.voice.captureWillOpen`), when the start fails, or after 45 seconds; then it also ends
  the Live Activity. Leftover activities end 30 seconds after the start when no call runs. Each
  JavaScript step of the start goes to the device log (category `VoiceIntent`) and to Settings >
  Support > Log. The open request also tells JavaScript whether the Live Activity and the microphone
  started, so the Support log shows the native part of a launch too.
- In the background, iOS refuses to activate a non-mixable audio session (`'!int'`). The speech
  module (`modules/speech`) keeps the mixing of a `playAndRecord` session that a call already uses,
  so it never changes a session that runs. It adds `.mixWithOthers` only when it sets a new category
  in the background, and removes it when the app is active. When iOS refuses the activation in the
  background, it deactivates the session, sets it as mixable and activates it again. Each session
  change and failure goes to the device log (subsystem `run.openbot.mobile`, categories `VoiceAudio`
  and `VoiceIntent`).
- When the call cannot start, the intent shows a short message and the app does not open: the app
  lock is on, no agent is chosen, no voice is set up, or the microphone does not listen in time.
- Send Message sends to the agent of Settings > Shortcuts with the sender of the share extension
  (`plugins/share-extension/ShareSender.swift` and the page `share-sender.html`, which the plugin
  also adds to the app target). A hidden web view with the Team client connects to the agent's
  server, sends the message and closes. The session token is the keychain item of the share
  extension. The intent returns when the server has the message, or after 24 seconds: iOS stops an
  intent after about 30. The reply comes as the notification of the server.
- A message that did not go opens in the composer of the chat from the card. A message with no
  answer from the server does not: it can be in the chat.
- A button of a card opens the app through `modules/shortcuts` (`ShortcutBridge`), which gives the
  target to `src/features/shortcuts/shortcuts-native.ts`.

Check the shortcuts on an iPhone, also with the app removed from the app switcher.

## Voice settings

Settings > Voice (`src/features/voice/screens/voice-settings-screen.tsx`) is one page: Preferred
languages, Speech recognition and Reply voice, then the settings of the chosen models, the
conversation settings and GPT live voice.

- The model pages (`voice-models-screen.tsx`, route `settings/voice-models?kind=listen|speak`) list
  the models of `src/features/voice/model/voice-models.ts`. A header menu filters them (all, on the
  phone, cloud), and a native search bar searches them. The first table holds the models with a
  grade of B or better for each preferred language; the second holds the rest. A row shows the
  description, the grades (one grade for each language, or the weakest one for 3 or more
  languages), and the speed. Tapping a row shows the size and where the model runs, with Use,
  Download, Stop, Remove (not for the model in use) or Set up (a cloud model with no key, or a
  voice server that is not set up).
- The models on the phone come from `@openbot/contracts/speech-models` with pinned revisions and
  SHA-256: Parakeet v3, Parakeet Ultra (the sherpa-onnx int8 conversion
  `tpmaerk/parakeet-ultra-sherpa-onnx-int8` of `moondream/parakeet-ultra`, loaded like Parakeet v3),
  Parakeet Unified, Qwen3-ASR, Whisper large-v3 turbo, Zipformer Thai (the int8 icefall GigaSpeech2
  files, `loadZipformerRecognizer`), Lomasub-open (the int8 files of `lomasub/lomasub-open-onnx`,
  saved under the Whisper turbo file names and loaded with `loadWhisperRecognizer`) and SenseVoice
  Small (`loadSenseVoiceRecognizer`, automatic language, digits for numbers).
- Settings > Voice shows no settings of one model. Supertonic 3 (voice and Listen) and the phone
  recognizer (its language) have a Set up link on the model page when they are ready, which opens
  `settings/voice-model-setup?model=supertonic|phone-recognizer`.
- Only my voice (`settings/voice-profile`) downloads the CAM++ speaker model
  (`voice-profile.ts`, pinned revision and SHA-256), records about 10 s of the user reading a text
  (capture mode `stream` with the conversation audio on, so the voice processing is the same as in a
  conversation), and saves the mean of the embeddings of 1.5 s windows (`speakerEmbedding`) in
  SecureStore. In a conversation, `setVoiceProfile` gives it to the capture: `SpeakerCheck` holds the
  first 1 s of each speech run, compares its embedding with the profile (cosine 0.35), checks again
  each 1.5 s, and
  passes only matching speech to the recognizer, the turn end and the interruption watch. A run too short to
  check (under 0.3 s) keeps the near-voice decision, and a rejected run is checked again each 1.5 s.
  On iOS, the device log line `Capture heard` shows the scores (`voiceScores`).
- The start and end sounds (`assets/sounds/voice-start.wav`, `voice-end.wav`) play with `playCue`, an
  `AVAudioPlayer` outside the capture and reply engines on iOS, and with `playPcm` on Android. The
  start sound plays with `playPcm` when the microphone is open and listening for the first time, so the
  echo canceller removes it from the capture. The end sound plays with `playCue`, so the stop of the
  capture engine does not cut it.
- Cloud and server models have a Set up link on the model page: ElevenLabs (`settings/elevenlabs`:
  key, voice, Listen, remove key), Groq (`settings/groq`: key, remove key) and the voice server
  (`settings/voice-server`). Groq Whisper large-v3 turbo records the turn and sends it as one WAV
  file to `api.groq.com`, as the voice server path does (`src/features/voice/model/groq.ts`).
- Whisper large-v3 turbo uses the files of the desktop (`WHISPER_TURBO_MODEL_FILES` in
  `@openbot/contracts/speech-models`) through sherpa-onnx (`loadWhisperRecognizer` in `modules/speech`).
  The language is automatic, and each decode allows 15 tokens per second, as on the desktop, so noise
  does not make it repeat words. It needs 6 GB of memory or more.
- The grades and speeds in `voice-models.ts` are OpenBot's estimates from the published language
  lists of each model, not measurements. Change them there.
- Preferred languages (`voice-languages-screen.tsx`) are saved in the voice settings
  (`preferredLanguages`). Until the user chooses, they are the phone's languages.

## Voice conversation audio

In a phone voice conversation (`src/features/chat/components/use-live-conversation.ts`), JavaScript
calls `setConversation` of the speech module (`modules/speech`). Dictation in the composer does not
change.

- **Focus on the user.** Silero VAD (`silero_vad.onnx`, MIT, the sherpa-onnx copy) tells speech from
  other sound. `pod install` and the Android build download it and check its pinned SHA-256; it is
  not in the repository. `VoiceFocus` (`ios/VoiceFocus.swift`, `android/.../VoiceFocus.kt`) learns the
  typical level of the user's speech in each conversation, and treats speech more than 10 dB below
  it as another person. `SpeechGate` sends to the recognizer
  only the user's speech, with 300 ms before and 500 ms after it. The phone recognizer and the
  streaming recognizers get silence in place of the other audio, so they do not stop for missing
  audio.
- **End of the turn.** With the native capture, the turn ends when the user did not speak for the
  pause of Settings > Voice (`onCaptureLevel` `speaking` is the user's voice). New words of other
  people do not keep it open. A turn ends after 60 seconds in all cases. The Android phone
  recognizer still ends the turn when no new words come.
- **Echo and noise.** On iOS the capture engine turns on voice processing (echo canceller and
  noise filter; automatic gain off, so the level still shows how near the speaker is; the least
  ducking of other audio on iOS 17 and later). The capture sets the session to `voiceChat` mode at
  once, so a Bluetooth headset changes the route only one time. It stays open between the turns of
  the conversation, and replies play through it without a session change, so the echo canceller
  hears them and the route stays. When the engine runs but its tap gets no audio for 1.5 seconds,
  such as after a route change, it opens again. Mute keeps the engine open in a call that can run
  in the background, because iOS does not let an app in the background open the microphone again;
  the capture only stops using the audio. While a reply plays, mute also keeps the engine, so the
  reply plays to its end. When it stops, the
  reply player leaves it, and at the end of the conversation the capture drops it, so only one
  voice-processing engine exists. While it runs, the background audio hold (silence on a second
  output engine) pauses: that engine changed the configuration of the microphone's engine and
  stopped it. Each engine start, stop, configuration change, interruption and route change goes to
  the device log (`VoiceAudio`). After each capture, the device log (`VoiceAudio`) shows how many frames
  had speech and the user's voice, and the levels. On Android, with
  Interrupt by speaking on and an echo canceller on the phone, the conversation uses the call audio
  mode, replies play as voice communication, and the microphone that waits for an interruption uses
  `VOICE_COMMUNICATION` with `AcousticEchoCanceler` and `NoiseSuppressor`.
- **Interrupt by speaking** (Settings > Voice, on by default). While a reply plays, and only when
  `conversationDuplex` is true (echo canceller or headphones), a `monitor` capture runs. After a
  grace of 800 ms, 400 ms of the user's voice in 500 ms pauses the reply (`onInterruption`), and
  the next capture starts with the audio from just before the interruption. JavaScript then waits
  up to 2.5 seconds for words that are not part of the reply text. With such words, the reply stops
  and the turn continues; without them, the reply continues. Each interruption goes to Settings >
  Support > Log.

## Source structure

The mobile app uses a feature-first structure. Expo Router files stay deliberately thin: `src/app`
defines URLs, route groups, guards, and navigator options, while screen implementations live with
the feature that owns them.

```text
src/
  app/                  Expo Router routes and layouts only
    (app)/              routes available to an authenticated session
  features/
    auth/               QR and email sign-in, session storage, and session context
    agents/             agent list, agent actions, and pin transitions
    chat/               chat screen and its focused UI sections
    search/             search model, controls, results, and screen
    servers/            server drawer and joining a server
    settings/           account settings screen
    shortcuts/          iOS shortcuts: the data that the native intents read, and Settings > Shortcuts
    workspace/          remote directory, WebRTC transport, live events, and workspace state
  shared/
    components/         UI used by more than one feature
    lib/                platform and infrastructure helpers
```

Keep code inside a feature until a second feature needs it. Move it to `shared` only when it has no
feature-specific behavior. Shared code must not import from features; direct feature-to-feature reuse
should stay explicit so it cannot turn into an accidental circular dependency.
Split screens into focused sections when they combine navigation, local state, and multiple distinct
UI regions; for example, chat owns separate header, message-list, and composer components.

## Design development

The mobile design system is documented in [`DESIGN.md`](./DESIGN.md). Read it before implementing or reviewing UI.

In short, use HeroUI Native for application content and reusable product components. Use native Expo Router and `@expo/ui` surfaces for navigation, headers, tabs, toolbars, search, menus, and route-level sheets so each platform owns its chrome and iOS can render Liquid Glass where the operating system supports it.

## Verification

Chat follows the [v0 chat interaction model](https://vercel.com/blog/how-we-built-the-v0-ios-app).
`use-chat-motion.ts` owns measurements, native blank-space insets, initial positioning, and send
animation sequencing. Message groups keep stable keys. Responses fill the blank space without
autoscrolling; the down-arrow returns to the latest content. Keyboard Controller absorbs keyboard
and composer growth into the blank space before shifting content at the end of the chat.

Streaming Markdown uses a bounded reveal pool (four active nodes, batches every 32 ms). It renders
the complete received text without a second typewriter queue. Reduced motion skips movement.
The floating composer uses the existing Expo glass components with an opaque accessibility fallback.
Mobile file attachments are currently disabled by `CHAT_ATTACHMENTS_ENABLED` in
`use-chat-attachments.ts`. The plus button shows a native Coming soon dialog; large pasted text
stays in the input. When enabled, the native menu on the plus button opens Files. The plus button and input share one row; there is
no separate paste button. The native multiline input grows to five lines, then scrolls internally;
its height limit follows the system font scale. Large text pasted into the input becomes a text attachment.
Photos, videos and other files pasted into the input become attachments through the local
`modules/composer-paste` native module; Expo Go does not have it and pastes text only. On iPhone, the chat camera
scans paper documents in its own preview: a patch of `expo-camera` finds the page in the preview with
Vision (`documentDetection`, `onDocumentDetected`) and straightens each photo
(`CameraView.correctDocumentAsync`). Android uses `CameraView.scanDocumentAsync` (the ML Kit document
scanner of Google Play services). The same patch adds `zoomFactor`, `exposureBias` and
`onCameraRangeChanged` for the dial. On iPhone it also adds Camera Control: `cameraControls` gives the
system zoom and exposure sliders and the pickers, `onCameraControlChanged` sends their changes, and
`captureButton` with `onCaptureButton` takes a photo when Camera Control or a volume button is pressed
(`AVCaptureEventInteraction`). The iOS build uses precompiled Expo modules (`EXPO_USE_PRECOMPILED_MODULES`), which ignore a
patch, so `expo.autolinking.ios.buildFromSource` and `expo.autolinking.android.buildFromSource` in
`package.json` list `expo-camera`. Add each Expo module that a native patch changes to both lists. Mobile uploads
use the released file-transfer protocol and are limited to 10 MB per file. Sending dismisses the
keyboard. The gesture area covers the chat and uses the measured composer height for dismissal.
The installed Keyboard Controller content-inset hit-test workaround enables scrolling in blank space.

Device verification must cover: first send with the keyboard open/closed; subsequent sends; short
and long responses; initial history position; scrolling up while streaming; down-arrow; multiline
composer growth at the end and in history; interactive keyboard dismissal and swipe-to-focus;
background/foreground; reduced motion/transparency; text/image/file paste; upload failure and retry.
Code blocks show the fence language and a Copy action. They use the same syntax tokenizer as
desktop, render native text, and retain plain text for unknown languages. Highlighting does not
change source whitespace. Copy writes only the source to the system clipboard.
The local model and protocol tests do not establish native animation quality.

```bash
bun run mobile:lint
bun run mobile:typecheck
bun run mobile:doctor
```

### Screen open times

`scripts/mobile-screen-open-e2e.ts` measures how fast screens open. It opens chat, agent info,
Settings, Server Settings and the Hidden chats sheet N times from the agent list, and writes the
p50 and p90 times to `.openbot-build/mobile-screen-open/<label>.json`. It drives the app through the
Metro inspector, so it needs no taps and no deep link prompts.

The app records the times with the Expo Router performance marks
(`unstable_enablePerformanceIntegration`), in `src/features/screen-metrics/screen-open-probe.ts`.
The probe runs only in a development bundle, or in a bundle that Metro builds with
`EXPO_PUBLIC_OPENBOT_SCREEN_METRICS=1`. It sends no data: the script reads the times over the
inspector. `focusMs` is the time from the push to the `expo-router:page-focused` mark, after the
screen content commits. `paintMs` adds two animation frames.

1. Start Metro and open a development build on a simulator. For times near a release build, start
   Metro with `EXPO_PUBLIC_OPENBOT_SCREEN_METRICS=1` and `--no-dev --minify`.
2. Sign in and open the agent list.
3. Run `bun scripts/mobile-screen-open-e2e.ts --runs=20 --label=before`. Options: `--metro-port`,
   `--screens=chat,settings`, `--device`, `--agent-id`, `--agent-server-id` and `--server-id`.
4. After a change, run it again with `--label=after --baseline=.openbot-build/mobile-screen-open/before.json`.
   The report then has the p50 and p90 differences.

The first run of each screen is in `cold`. `warm` has the other runs. Compare runs on the same
simulator, with the same data and the same bundle mode.

### Load with many agents

`scripts/mobile-agent-load-perf-e2e.ts` (`bun run perf:mobile-agent-load`) measures the JavaScript
work of the app with many agents. It reads `src/features/screen-metrics/workload-probe.ts` over the
Metro inspector. The probe has the same switch as the screen open probe and sends no data.

- Start: it starts the app again `--startups=<n>` times with the `--relaunch=<command>` command and
  records the blocked frame time, the longest frame and a CPU profile of the first 20 seconds.
- Idle: blocked frames and CPU time in 5 seconds with no events.
- Event storms: it sends agent events (turn start, progress, reply text, turn end) for 1, 10 and 100
  agents through the same handler as the events from the server, and records the CPU time per event.

It writes `.openbot-build/mobile-agent-load-perf/<label>.json` and one `.cpuprofile` file for each
step. Use `--metro=<url>`, `--device=<inspector device name>` and `--baseline=<earlier report>`.

A Release build has no inspector. Build it with `EXPO_PUBLIC_OPENBOT_SCREEN_METRICS=1` and
`EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL=http://127.0.0.1:<port>`, and run the script with
`--control=<port>`. The app then asks the script for the next step over HTTP after it shows the agent
list. On Android, run `adb reverse tcp:<port> tcp:<port>` first. This mode records the blocked frame
time and the wall time, but no CPU profile. `--startups-only` skips the event storms.
For a host with many agents, seed the development profile with `bun run dev:seed --scale=agents:96`.

### Chat open, media and streaming

`scripts/mobile-chat-perf-e2e.ts` measures a Release build through
`src/features/screen-metrics/chat-perf-probe.ts`. It has the same switch as the probes above and
uses the same control channel. Build the app with `EXPO_PUBLIC_OPENBOT_SCREEN_METRICS=1` and
`EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL=http://127.0.0.1:<port>`, then run
`bun scripts/mobile-chat-perf-e2e.ts --control=<port> --relaunch=<command> --settle-ms=3000`.

- Chat open: the time until the rows of 5 agent chats and 3 channels show, and until the server
  page arrives, for the first and the second open.
- Media: the download time of the files `perf-small.png`, `perf-medium.png` and `perf-large.mp4`
  in the chat `scale-001`. Add them to a seeded profile with your own data.
- Model files: the time of a speech model file download from HuggingFace (`--platform=android`
  uses the Android download call).
- Streaming: a reply of 300 words at 50 words per second, sent through the event handler. The report
  has the time until the first word shows and the time after the last word arrived until it shows.

`--offline` opens the chats with the host stopped, and `--once` skips the second open. Use
`--agents=` and `--channels=` to choose the chats and `--baseline=<earlier report>` to compare.
It writes `.openbot-build/mobile-chat-perf/<label>.json`.

### Workspace cache: start and background

`scripts/mobile-workspace-cache-perf-e2e.ts` measures the encrypted workspace cache
(`src/features/workspace/model/workspace-cache.ts`) in a Release build through
`src/features/screen-metrics/workspace-cache-perf-probe.ts`. Build the app with
`EXPO_PUBLIC_OPENBOT_SCREEN_METRICS=1`, `EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL=http://127.0.0.1:<port>`
and `EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL_AT_BOOT=1`, then run
`bun scripts/mobile-workspace-cache-perf-e2e.ts --control=<port> --relaunch=<command>`. On Android,
run `adb reverse tcp:<port> tcp:<port>` first.

The probe signs the app in to an account service that does not answer (`http://127.0.0.1:9`) and
writes a cached workspace of 60 agents, 30 chats and 12 channels with 50 messages each. Use a
simulator or emulator that is signed out: the probe does not replace a real session.

- Cold start (`--cold-boots`): the script starts the app again and reads the times of the cache
  marks in `src/features/screen-metrics/perf-marks.ts`. `cacheWaitMs` is the time that the start
  path waits for the cache. `startToAgentsMs` and `startToPagesMs` go from the first workspace
  render until the saved agents and chats are in the stores.
- Background: the time of a full write and of a write after one chat changed (`light` and `heavy`
  data), and the longest frame during each write.
- Read: the time to read the saved workspace and all its chats with a new cache object.

It writes `.openbot-build/mobile-workspace-cache-perf/<label>.json`. Use `--baseline=<earlier
report>` to compare. `scripts/mobile-workspace-cache-e2e.ts` checks the upgrade and rollback of the
cache files against the code of `main` and of the first released format.

### Routine schedule

`scripts/mobile-routines-perf-e2e.ts` measures how fast the Schedule screen of a server loads, through
`src/features/screen-metrics/routines-perf-probe.ts`. It has the same switch and control channel as
the probes above. Build the app with `EXPO_PUBLIC_OPENBOT_SCREEN_METRICS=1` and
`EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL=http://127.0.0.1:<port>`, open the agent list, then run
`bun scripts/mobile-routines-perf-e2e.ts --control=<port> --label=<name>`.

- For each added latency in `--latencies=` (default `0,150,400` ms), it opens the screen `--runs=`
  times (default 3) with an empty cache, and one time with the cache. The latency is added before
  each team request, so a slow network costs as much as its round trips.
- The report has the time until the routines show, the time until all loaded weeks arrive, the
  number of team requests, and the blocked frame time and the longest frame while the screen loads.

For a host with many routines, seed it with `bun run dev:seed --scale=agents:40,channels:10,routines:3`.
The seeded routines are inactive, so they do not start agent turns. Use `--baseline=<earlier report>`
to compare. It writes `.openbot-build/mobile-routines-perf/<label>.json`.

### Many routines

`scripts/mobile-routines-lag-perf-e2e.ts` measures how the number of routines on a server changes the
app. It uses the same switch and control channel as the probes above, and
`src/features/screen-metrics/drawer-perf-probe.tsx` for the side menu. Start `bun run dev`, build the
app with `EXPO_PUBLIC_OPENBOT_SCREEN_METRICS=1` and
`EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL=http://127.0.0.1:<port>`, pair it, then run
`bun scripts/mobile-routines-lag-perf-e2e.ts --control=<port> --routines=40 --active=on --schedule=interval --relaunch=<command>`.

- Before it measures, it deletes all agent routines of the dev app over its debug port and makes
  `--routines` new ones. `--active=on` turns them on. `--schedule=interval` runs them every 3 to 15
  minutes, from 90 minutes after the start, so they start no agent turn during the run. Without it
  they run daily. `--skip-setup` keeps the routines.
- It starts the app again and records the blocked frames of the start, of 5 idle seconds, of 5 side
  menu opens with an empty routine cache, of 3 Schedule page opens, of 5 chat opens and of an event
  storm. For the side menu, it records the JavaScript and the UI thread frames and the team requests.

It writes `.openbot-build/mobile-routines-lag/<label>.json`. The Android emulator draws about 30
frames each second, so compare the side menu with the idle time of the same run.

## EAS

The project is linked to EAS and has development, preview, and production build profiles in `eas.json`. EAS gives the
build credentials, the build numbers and the public values of each environment. The app does not use
EAS Update: see [over-the-air updates](#over-the-air-updates).

```bash
cd apps/mobile
bunx eas-cli@latest build --profile development --platform ios
bunx eas-cli@latest build --profile development --platform android
```

Cloud builds require the final `ios.bundleIdentifier` and `android.package` values in `app.json`. Store submission also requires Apple Developer and Google Play Console credentials.

### Local TestFlight build

On a Mac with Xcode 27.1 or newer (see the iPhone Duo note below), CocoaPods, Fastlane, and this
project's Node and Bun versions installed, sign in to Expo with `bunx eas-cli@latest login` from
`apps/mobile`. An active Apple Developer membership is required for signing and TestFlight
distribution.

From the repository root, run:

```bash
bun run mobile:ios:build:local
```

From `apps/mobile`, the equivalent command is `bun run ios:build:local`.
This runs EAS Build locally with the `production` profile and writes
`/private/tmp/openbot-testflight.ipa`. Each successful build replaces that output file.
The profile uses remote build numbers and increments the build number automatically.
EAS CLI prompts for signing credentials when needed.

The build loads `Plain text` and `Sensitive` variables from the EAS `production` environment.
Variables with `Secret` visibility must be supplied in the local environment.
See [OpenPanel configuration](#openpanel-product-analytics) for the required analytics variables.

To upload, open Apple's Transporter app, sign in, add the `.ipa`, and select **Deliver**.
After Apple processes the build, select it in App Store Connect under **TestFlight** and assign
it to a tester group. Upload is manual; the command does not run EAS Submit.

### GitHub Actions TestFlight release

The `Release iOS to TestFlight` workflow builds the selected `main` commit on a GitHub-hosted
`xcode-27` runner (a GitHub preview image) with Xcode 27.1. Expo SDK 58 compiles with Xcode 26.4 or
newer, but iOS decides the iPhone Duo layout from the SDK of the build: an iOS 26 SDK build shows in
a small window in the middle of the open iPhone Duo, and only the iOS 27.1 SDK fills the screen and
moves the bars into the vertical rail. Keep Xcode 27.1 or newer, and check `DTSDKName` in the IPA
`Info.plist` after a runner change. The desktop release's `macos-14` runner is not suitable. EAS CLI
24.1.2 runs with `--local --non-interactive`, so compilation uses GitHub Actions compute. Fastlane
uploads directly to Apple without EAS Submit.

One-time setup:

1. In GitHub repository settings, create the `release-ios` environment. Under deployment branches
   and tags, select only the `main` branch.
2. Add environment secrets `EXPO_TOKEN`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, and `ASC_PRIVATE_KEY`.
   The Expo token needs access to the OpenBot project. The Apple secrets are the Key ID, Issuer ID,
   and full `.p8` contents of an App Store Connect team API key with the App Manager role.
3. Keep the iOS distribution certificate and provisioning profiles configured in EAS. CI downloads
   these existing credentials. If they expire or need repair, update them interactively through
   EAS before retrying; the upload API key is not passed to the build step. Each target has its own
   profile: the app, `ExpoWidgetsTarget` (`run.openbot.mobile.ExpoWidgetsTarget`),
   `OpenBotNotificationService` (`run.openbot.mobile.NotificationService`, the Notification Service
   Extension) and `expo-sharing-extension` (`run.openbot.mobile.ShareExtension`, the share extension).
   Each extension needs the App Group `group.run.openbot.mobile`. When a release adds a
   target, set up its profile interactively once (`bunx eas-cli credentials -p ios`) before CI builds
   it. Keep the saved push key; do not let EAS make a new one.
4. Keep the OpenPanel variables in EAS `production` with `Plain text` or `Sensitive` visibility.
   `Secret` variables are unavailable to this local build. Do not copy these values into source.
5. Ensure App Store Connect has the app `run.openbot.mobile` and the intended TestFlight group.

After this workflow is merged into `main`, authenticate GitHub CLI with `gh auth login`, then run
from the repository root:

```bash
bun run mobile:ios:release:testflight
```

From `apps/mobile`, run `bun run ios:release:testflight`.

This dispatches a release of remote `main`, including no local or uncommitted changes. The command
returns after dispatch; follow the run in GitHub Actions under **Release iOS to TestFlight**.
You can also select **Run workflow** on `main` in GitHub. The workflow does not run on pushes,
pull requests, or desktop release tags. Concurrent iOS releases are serialized; GitHub can replace
an older pending run with a newer request, so avoid dispatching the same release repeatedly.

The workflow checks source before building. EAS increments the remote iOS build number; a failed
build can consume a number. The marketing version stays in `app.json` and is not changed by dispatch.
To release a new marketing version, run `bun run mobile:release:patch`, `mobile:release:minor` or
`mobile:release:major` first. It moves the notes in `apps/mobile/changelog.d` into
`apps/mobile/CHANGELOG.md`, which the Mobile tab of the public `/changelog` page shows, and sets the
version in `app.json`, `package.json` and `bun.lock`. Merge that change to `main`, then dispatch the release.

The new section is `## [x.y.z] - In review`, and `/changelog` does not show it. Apple and Google
review a build on their own, and each can take days. When testers can install the build from one
store, run `bun run mobile:release` and select 3, or `bun run mobile:release:published ios` (or
`android`). It writes today's date for that store, for example `## [x.y.z] - 2026-10-14 (Android)`,
and raises that store's `cloudServers` and `browser` flags and newest version in
`apps/auth-api/src/server/mobile-features-config.ts`. Merge that change to `main`. After the Worker
deploy, the site shows the version with that store and the other store as "In review". Then run
`gh workflow run mobile-release-announcement.yml --ref main` to post that store on Discord. When the other store makes the build available, do the same for that store.
The heading becomes `## [x.y.z] - 2026-10-14 (Android), 2026-10-16 (iOS)`, or `## [x.y.z] - 2026-10-14`
when both dates are the same. Use `both` when the two stores make the build available on the same day.
For an older version, add `--version x.y.z`. A new `mobile:release:*` stops while no store has the
current version.

A store that will never ship a version, because a newer one replaced it, is skipped:
`## [x.y.z] - 2026-11-01 (iOS), Skipped (Android)`. `/changelog` shows it as skipped, and Discord gets
no post. When you mark a newer version as available, the menu asks to mark the older versions that
the store still reviews as skipped (`--skip-older` on the command). Menu step 4 marks a version as
skipped by hand, or as in review again.

### Release menu

`bun run mobile:release` shows the state of the newest versions on each store and their posts, and
one menu for each step. Press a digit; Enter selects the first choice, and 0 goes back.

1. Prepare a new version (`prepare-release.ts --mobile`).
2. Build and send to TestFlight or Google Play (dispatches `release-ios.yml` or `release-android.yml` on `main`).
3. Mark a version as available in a store, with its flags and the skip of older versions.
4. Mark a version as skipped, or in review again.
5. Write the Discord highlights.
6. Show the live state: the flags and `/changelog` of production, and the posts that are due or wait.

A step that changes files needs a clean working tree. It makes a branch from the `main` of GitHub,
commits (the pre-commit hook runs), pushes, opens the pull request with the release title and body,
and goes back to your branch. It can also turn on auto-merge. The menu never merges by itself.

The signed `.ipa` is saved as a GitHub Actions artifact for seven days before upload. If upload
fails, download that artifact and retry with Transporter to avoid rebuilding. Re-running the full
workflow creates a new build number.

A successful workflow means Apple accepted the upload. Fastlane does not wait for Apple processing
or assign tester groups. Configure automatic distribution for an internal group in App Store Connect,
or assign the processed build manually. External testing can require Beta App Review. This workflow
does not submit the app for public App Store release.

The workflow uses the runner's installed Fastlane and CocoaPods and prints their versions. Update
the selected Xcode and EAS CLI versions when upgrading Expo. GitHub Actions usage and limits apply.
See [local EAS builds](https://docs.expo.dev/build-reference/local-builds/) and
[Fastlane TestFlight upload](https://docs.fastlane.tools/actions/upload_to_testflight/).

### GitHub Actions Google Play release

The `Release Android to Google Play` workflow builds the selected `main` commit on a GitHub-hosted
`ubuntu-24.04` runner with JDK 17 and the runner's Android SDK. EAS CLI 24.1.2 runs with
`--local --non-interactive`, so compilation uses GitHub Actions compute. Fastlane 2.240.1 uploads
the `.aab` directly to Google Play without EAS Submit. The workflow uploads only to the `internal`
or `alpha` (closed testing) track. Promote a release to production in Play Console.

One-time setup:

1. In GitHub repository settings, create the `release-android` environment. Under deployment branches
   and tags, select only the `main` branch.
2. Add environment secrets `EXPO_TOKEN` and `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY`. The Expo token is the
   same as in `release-ios`. The Google secret is the full JSON key of a Google Cloud service account.
3. In the Google Cloud project of that service account, enable the Google Play Android Developer API.
   In Play Console, under **Users and permissions**, invite the service account email and give it
   access to `run.openbot.mobile` with the release permissions for testing tracks.
4. Keep the Android upload keystore configured in EAS as the default build credentials. CI downloads
   it. Play App Signing keeps the app signing key; the EAS keystore is the upload key.
5. Keep the OpenPanel variables in EAS `production`, as for iOS.
6. Google Play accepts API uploads only after the app has one bundle. For the first release, dispatch
   the workflow with `upload` cleared, download the `android-*` artifact, and upload the `.aab` in
   Play Console under **Test and release → Testing → Internal testing**. Until the app has a
   published release, Play accepts only draft releases: dispatch with `release_status` set to `draft`
   and roll out the release in Play Console.
7. Commit `apps/mobile/google-services.json`, the Firebase file of the Android app
   `run.openbot.mobile`. `app.config.js` adds it when it exists. Without it the build has no Firebase,
   and Android gets no notifications. The file has public identifiers only. The account service has
   the key that sends (`FCM_SERVICE_ACCOUNT` in [the account service](../auth-api/README.md)).

After this workflow is merged into `main`, run from the repository root:

```bash
bun run mobile:android:release:play
```

From `apps/mobile`, run `bun run android:release:play`. This dispatches a release of remote `main`
to the `internal` track with status `completed`. To choose another track, status, or a build without
upload, select **Run workflow** on `main` in GitHub, or run
`gh workflow run release-android.yml --ref main -f track=alpha -f release_status=draft -f upload=true`.

EAS increments the remote Android `versionCode`; a failed build can consume a number. iOS and Android
use the same marketing version in `app.json` and the same notes in `apps/mobile/CHANGELOG.md`. Run
`bun run mobile:release:published android` when testers can install the build from Google Play.
The signed `.aab` is saved as a GitHub Actions artifact for seven days before upload. If upload fails,
upload that artifact in Play Console to avoid rebuilding.

A successful workflow means Google Play accepted the bundle on the selected track. Fastlane does not
upload store metadata, screenshots or release notes. Write the release notes in Play Console.

Each Android form factor with its own bundle has its own versionCode range of 100000000 codes, so
the codes of two bundles of `run.openbot.mobile` never collide:

| Form factor | versionCode |
| --- | --- |
| Phone, tablet, foldable and Android XR (one bundle) | the EAS build number, below `100000000` |
| Wear OS | `100000000` plus the phone versionCode |

A new form factor bundle takes the next range: `200000000`, `300000000` and so on. Google Play
accepts versionCodes up to `2100000000`. The Wear OS build stops when the phone versionCode reaches
`100000000`.

With `wear` selected, the workflow also builds the Wear OS app (`wear-production` profile) and
uploads it to the Wear OS track of the same testing track:
`wear:internal` for `internal` and `wear:alpha` for `alpha`. The Wear OS form factor and that track must
exist in Play Console first; else Google Play answers `Track not found`. A failed Wear OS upload does
not stop the build record or the APK of the phone bundle. Upload the `android-wear-*` artifact in Play
Console, on the Wear OS track, to avoid a new build.

To build a signed `.aab` on your computer, run `bun run mobile:android:build:local`. It needs JDK 17
and the Android SDK, and writes `/private/tmp/openbot-play.aab`.
See [Fastlane Google Play upload](https://docs.fastlane.tools/actions/upload_to_play_store/).

### Android APK

openbot.run offers the Android app as an APK, for a phone with no Google Play: the "Get the APK"
link on the Android card of the home page, the "Android · APK" entry of its download menu, and the
second button on `/download/android`. They open `/download/android/latest`, which redirects to the
file on GitHub.

The file is the universal APK that Google Play makes from the store bundle. Google Play signs it
with the app signing key, so it has the signature of the app on Google Play: a user can change
between the two without removing the app, and no second key or second build is necessary.

The APK is not public after the build. It becomes public when the version is marked as available.

**Stage, after the build.** After each upload, `Release Android to Google Play` calls the
`Stage the Android APK` workflow (`release-android-apk.yml`) with the build number:

1. Fastlane (`fastlane android apk`) downloads the universal APK of that `versionCode` from Google
   Play, with the `GOOGLE_PLAY_SERVICE_ACCOUNT_KEY` of the `release-android` environment.
2. `scripts/android-apk-release.ts stage` reads the package, the version and the build number in
   the file and checks its signature. It stops when the file is not that build.
3. The script puts the file on the draft GitHub release `android-v<version>` as
   `OpenBot-<version>.apk`. Only people who can write to the repository see a draft. A second build
   of a version replaces the file of the first. The release notes have the SHA-256 of the file and
   of the signing certificate.

The workflow saves no workflow artifact of the APK: each signed-in GitHub user can download the
artifacts of a public repository. The signed `.aab` of the build is such an artifact for seven days.

**Publish, when the version is marked as available.** The site offers the APK of
`MOBILE_LATEST_VERSIONS.android` (`apps/auth-api/src/server/mobile-features-config.ts`), so the APK
and Google Play give the same version. `bun run mobile:release:published android` sets that version.
When that change is on `main`, the `Publish the Android APK` workflow (`publish-android-apk.yml`)
makes the draft of that version public (`scripts/android-apk-release.ts publish`). The account
Worker deploys at the end of CI, some minutes later, so the file is there before the site links to
it. The release is a GitHub prerelease, as the remote desktop runtime releases are: a prerelease
cannot become the "latest" release, so desktop downloads and updates do not change, and the notes
of the next desktop release do not start from it. The workflow fails if the "latest" release changed.
Do not publish the draft by hand in the GitHub page with the prerelease mark cleared.

The site makes the link from the version and does not ask GitHub. So the publish workflow fails when
the version has no release: the link on the site is then dead. Stage the APK of that version, then
start `Publish the Android APK` again. `ANDROID_APK_FIRST_VERSION` in the same file hides the APK
download while it is `null` or newer than the newest Google Play version. It is `1.4.11` now.

**Play's automatic integrity protection must stay off.** With it, the APK that Google Play makes
has an installer check (`com.pairip.licensecheck`). After an install from the file, the app shows
"Get this app from Play" and does not continue. The APK of 1.4.9 was public on 2026-11-13 and showed
this. The protection is off in Play Console (Protected by Google Play > Automatic protection:
"Installer check: off") since 2026-11-16. It changes only new uploads, so builds up to 1.4.10 still have it, and
the first APK is the one of 1.4.11. Do not turn the protection on again: each APK on the site then
stops after an install.

The service account must have the Play Console permission to download the generated APKs of the
app. Without it, Google Play answers "The caller does not have permission" (run 43252109769). The
account of 2026-11-12 has it: run 43385420725 downloaded the APK of build 25.

When the stage job fails, the store build and its record are not affected. Run the failed jobs
again. To stage the APK of a bundle that Google Play already has, such as a build that you uploaded
in Play Console, start the workflow with its build number:

```bash
gh workflow run release-android-apk.yml --ref main -f version_code=<versionCode>
gh workflow run publish-android-apk.yml --ref main   # only when the site already offers this version
```

A release that is public keeps its file. To replace it with another build of the same version, add
`-f replace=true` to the first command.

A build with `upload` cleared has no APK until Google Play has its bundle. If Google Play has more
than one signing key for the app, Fastlane stops and lists them; the lane does not select one.

A phone with the APK gets over-the-air updates as a phone with the store app does. For a new store
version, Update in the app opens the `market://` link of the app. When no app on the phone opens
that link, it opens `/download/android`. Another store app can take the link and show no result
(not tested on a device); the user then downloads the APK from the site. Notifications use Firebase Cloud Messaging, so a phone with no Google Play services gets none.
See [Fastlane universal APK download](https://docs.fastlane.tools/actions/download_universal_apk_from_google_play/).

### Discord announcement

Each store gets its own post in the OpenBot Discord when users of that store can see the version.
The source is `apps/mobile/CHANGELOG.md`; the gate is production. The `Announce mobile release on
Discord` workflow (`mobile-release-announcement.yml`) runs only when you start it. After the
production deploy of a store release, run `gh workflow run mobile-release-announcement.yml --ref main`,
or select "Run the announcement workflow now" in `bun run mobile:release`. It posts a version for a
store only when the account Worker lists the version in `/v1/mobile/changelog?platform=<store>` and
gives it the newest version and the flags of `apps/auth-api/src/server/mobile-features-config.ts` in
`/v1/mobile/features`. Thus the post never comes before the deploy of the flags, the browser and
`/changelog`.

A tag `mobile-announced/v<version>/<store>` records each post. The workflow creates the tag, then
posts; a failed post removes the tag, so you can run the workflow again. A version with a tag gets no post
again. Only the newest dated version of each store gets a post, from 1.4.7 on. The desktop release
has its own post and its own workflow (`docs/RELEASING.md#discord-announcement`).

| Event | Title | Line under the title |
| --- | --- | --- |
| The first store | `OpenBot vx.y.z is out on iOS` | `The Android version comes out later.` |
| The second store | `OpenBot vx.y.z is out on Android` | `It is already out on iOS.` |
| Both stores in the same run | `OpenBot vx.y.z is out on iOS and Android` | none |
| The other store skipped the version | `OpenBot vx.y.z is out on iOS` | none |

The message mentions the `Mobile Release Pings` role, then has the title, the highlights, and one
line of links to each store that has the version and to `Full Changelog`, the version on the Mobile
tab of `/changelog`. It notifies only that role.

Before the first store has the build, select the 3 to 5 changes in the version section that have
the largest effect on users, and write them with the version in `apps/mobile/release-announcement.json`:

```json
{ "version": "x.y.z", "highlights": ["...", "...", "..."] }
```

Use the highlight rules of the desktop announcement. Both posts of a version use the same file.
Replace the highlights of the previous version; the file holds only one version. Run
`bun scripts/discord-mobile-release-announcement.ts check x.y.z` to see the posts.
`bun run mobile:release` and `bun run mobile:release:published` stop while the file is not ready,
and the Changelog workflow stops a pull request that adds a store date before the file is ready.

`bun scripts/discord-mobile-release-announcement.ts plan` shows the posts that are due and why the
others wait. To post a version again, or an older one, run
`gh workflow run mobile-release-announcement.yml --ref main -f version=x.y.z -f stores=ios -f again=true`.
For a post that you sent by hand, run
`bun scripts/discord-mobile-release-announcement.ts mark-posted x.y.z ios`, so the workflow does not send it again.

One-time setup:

1. In GitHub repository settings, create the `release-mobile` environment. Under deployment branches
   and tags, select only the `main` branch.
2. In Discord, open the settings of the announcement channel, then Integrations > Webhooks. Make a
   webhook named `OpenBot` with the OpenBot icon. Add its URL as the environment secret
   `DISCORD_MOBILE_RELEASE_WEBHOOK_URL`. It can be the same channel as the desktop post.
3. In Discord, turn on Developer Mode, open Server Settings > Roles, right-click `Mobile Release Pings`
   and select Copy Role ID. Add the ID as the environment variable `DISCORD_MOBILE_RELEASE_ROLE_ID`.
4. A tag ruleset must let GitHub Actions create and delete tags that start with `mobile-announced/`.

## Over-the-air updates

An over-the-air (OTA) update sends a new JavaScript bundle to the phones that have a store binary.
It needs no store review. The phones get it from OpenBot's own update server,
[`apps/mobile-updates`](../mobile-updates/README.md) at `https://updates.openbot.run`, not from EAS
Update. `expo-updates` is the client in the app.

Version 1.4.8 and earlier binaries ask Expo's server and get no update. A binary cannot change its
update server, so only a newer store version can get one.

### What an update can change

An update can change the TypeScript of `apps/mobile/src` and of the workspace packages that the app
imports, and the images and fonts that this code imports.

An update cannot change native code or native settings. Each binary has a runtime version: the
fingerprint, a hash of all that the native build reads (`fingerprint.config.js`). A phone asks only
for updates of its own runtime version, and the publish command refuses a commit whose runtime
version no store build has. A change to one of these makes a new runtime version and thus needs a
store build:

- `app.json` (also `version`), `app.config.js`, `eas.json`, `.gitignore` and the `scripts` of
  `apps/mobile/package.json`. Put a new script in the root `package.json`.
- `modules/`, `plugins/`, `certs/`, `assets/sounds`, and the assets that `app.json` names.
- A native dependency, and a file in the root `patches/` folder.
- The share extension code (`src/features/share/extension/share-sender.ts`).

`mobile:release:patch` changes `version`, so it starts a new runtime version. An update goes only to
the store version that `app.json` has now.

On a pull request, the CI job `Mobile runtime version` says when the change makes a new runtime
version. After such a change is on `main`, `main` cannot go to the current store build as an update.

### Commands

Run them from the repository root. The publish, rollout and rollback commands start the
`Mobile OTA update` workflow for the current branch, so push the branch first.

| Command | Use |
| --- | --- |
| `bun run mobile:ota:check` | Shows the runtime version of this checkout and the store builds that can get it. It changes nothing. |
| `bun run mobile:ota:publish -- --platform all --message "Fix the chat scroll"` | Publishes the current branch to all phones of the store builds that can get it. `--platform ios` or `android` selects one platform. `--rollout 10` gives it to 10% of the phones. `--dry-run` runs the checks and the guard, and publishes nothing. |
| `bun run mobile:ota:rollout -- --platform all --rollout 50` | Changes the percentage of phones that get the current update. |
| `bun run mobile:ota:rollback -- --platform all` | Takes the current update back. Phones get the earlier update again, or with `--to-embedded` the bundle in their binary. |
| `bun run mobile:ota:status` | Shows what the update server gives the phones of each store build. It changes nothing. It asks with no install ID, so during a rollout under 100% it shows the earlier update or "no update". |
| `bun run mobile:release:ota -- --base <store build tag> --platform all` | Writes the release notes of an update. See [the notes of an update](#release-notes-of-an-update). |

Add `--channel preview` to send an update to internal builds of the `preview` profile only. Such a
build has no tag, so the guard does not stop this publish: build the preview binary from the same
commit, or from a commit with the same runtime version (`mobile:ota:check` prints it).

### Publish a fix

1. Merge the fix to `main` with its note file in `changelog.d`.
2. Run `bun run mobile:ota:check`. When it names the store builds, `main` has no native change since
   those builds, and all of `main` can go out.
3. Write the notes with `bun run mobile:release:ota`, and merge that change before the publish. The
   update banner reads the notes from the account service when the update is ready on the phone; a
   phone that gets the update before the notes deploy never shows them. Wait for the
   `Deploy Cloudflare production` job of the merge, and confirm that
   `https://openbot.run/v1/mobile/changelog?platform=ios&after=<store version>` has the new section.
4. Run `bun run mobile:ota:publish -- --platform all --message "<what the update does>"`.
5. Follow the workflow in GitHub Actions. It runs the mobile lint, typecheck and tests, the guard,
   `expo export`, and the upload. Its summary names each update ID and the store builds that get it.

The `release-mobile-ota` agent skill (`.agents/skills/release-mobile-ota`) does these steps with the
checks before and after the publish.

When step 2 says that the checkout needs a store build, `main` has a native change. Then:

1. Make a branch from the commit of the store build. `mobile:ota:check` prints the command, such as
   `git switch -c mobile-hotfix/1.5.0 <commit>`. Each store build has a tag
   `mobile-build/<platform>/<version>/<build>/<runtime version>`.
2. Cherry-pick only the fix. Do not pick a commit that needs native code that the store build does
   not have: the guard cannot see that the JavaScript calls a module that is not in the binary.
3. Push the branch and publish from it, as above. The workflow runs only on `main` and on
   `mobile-hotfix/*` branches.

iOS and Android can have store builds from different commits. Publish each platform from a commit
that its store build accepts.

### Rollout and rollback

- A rollout change and a rollback do not use the runtime version of the branch. They find the store
  builds of each platform that have an update now, from the `mobile-build/` tags. So they work from
  `main` also after a native change, and `--platform all` changes each platform that has an update
  and names a platform that has none. When two store versions of one platform have an update, or for
  a build with no tag such as a `preview` build, name the binary: `--platform ios --runtime <version>`.
  `bun run mobile:ota:status` prints the runtime version of each store build.
- With `--rollout`, each install has a fixed place, so the same phones stay in the rollout while the
  percentage grows. The other phones keep the earlier update.
- A phone does not go back to an older update. So a rollback publishes the earlier bundle again as a
  new update. With no earlier update, or with `--to-embedded`, the server sends a signed instruction
  to use the bundle in the binary. A second rollback always returns to the bundle in the binary.
- A phone takes a rollback as it takes an update: the header comes, and **Update** restarts the app.
  Without the tap, the next cold start uses the earlier bundle. At a cold start, `expo-updates` on
  Android reports no pending update for a rollback, so the app fetches it again to show the header.
- `mobile:ota:rollout` and `mobile:ota:rollback` work from each branch and from a checkout that is
  not up to date. They run the workflow on `main`.
- If an update stops at launch, `expo-updates` starts the bundle in the binary and reports the update
  as failed. The server does not send that update to that phone again.
- A change reaches all phones after 30 seconds at the latest, which is the cache time of the server.

### How a phone gets an update

The app asks the server at a cold start, and again when it comes back to the foreground, at most
one time in 15 minutes (`src/features/app-update/model/app-update.ts`). The cold start counts as a
check, so to see a new update or a rollback at once, close the app fully and open it. It downloads a new bundle in
the background. The home header then shows **A new OpenBot is ready**, and **Update** restarts the
app with the new bundle. Without the tap, the next cold start uses it. The bundle is about 25 MB;
the server sends it compressed, and the phone downloads only the assets that it does not have.

**Settings → About** shows the short update ID after the version and build, and the support log
names the bundle, the channel and the runtime version.

### Release notes of an update

An update keeps the store version, so its notes get a section with a fourth number: `1.5.0.1` is the
first update of `1.5.0`.

```bash
bun run mobile:release:ota -- --base <store build tag or commit> --platform all
```

`--base` is the tag or commit of the store build, such as a `mobile-build/` tag. Name only the
platforms whose store has the version: the command stops for a platform that still reviews it, and
its heading then needs that platform when the store has the version.

The command moves only the note files in `changelog.d` that are new since `--base` into that section.
The guard has shown that this range has no native change, so no line in it needs a new binary. The
other files stay for the next store version. See
[the notes of OTA updates](changelog.d/README.md#ota-updates).

### Rules

- An update must not write data that the bundle in the binary cannot read. A rollback, or a start
  after a failed update, runs that older bundle with the data that the update wrote. This is true
  for `SecureStore` keys, files in the cache and the workspace copy.
- New code that needs a native module must check that the module is there, or use a feature flag of
  the app version (`useMobileFeature`), so that it does nothing in an older binary.
- `scripts/mobile-ota.ts` exports with `EXPO_NO_BUNDLE_SPLITTING=1`. Without it, `expo export` of
  Expo CLI 58 stops at the DOM components with `Asset not found: _expo/static/js/web/__common-…js`.
  The DOM components of an update are thus one file each, and those in a binary are split. Check the
  previews of a chat (diagram, PDF, spreadsheet, HTML page, audio) on a phone after a change to a
  DOM component.
- Do not change `updates.url`, the certificate or the key ID. Binaries with the old values would get
  no update.

### One-time setup of over-the-air updates

1. The update server: see [its README](../mobile-updates/README.md#deployment).
2. In GitHub repository settings, the `release-mobile-ota` environment has the deployment branches
   `main` and `mobile-hotfix/*`. Add required reviewers there if a second person must approve each
   publish.
3. Environment secrets of `release-mobile-ota`:
   - `MOBILE_OTA_PRIVATE_KEY`: the PEM text of the update signing key.
   - `MOBILE_OTA_R2_ACCESS_KEY_ID` and `MOBILE_OTA_R2_SECRET_ACCESS_KEY`: an R2 API token with
     **Object Read & Write** for the bucket `openbot-mobile-updates` only. The token in Cloudflare
     is `openbot-mobile-ota-publish`. The access key ID is the ID of the token, and the secret
     access key is the SHA-256 of its value.
   - `EXPO_TOKEN`: the same token as in `release-ios`. The workflow reads the public values of the
     EAS environment with it, such as the OpenPanel client. It does not use EAS Update.
   The workflow also reads the repository variable `CLOUDFLARE_ACCOUNT_ID`.
4. The release workflows make the `mobile-build/` tags. No tag rule may stop GitHub Actions from
   making them.

The signing key pair comes from `expo-updates codesigning:generate`. The certificate
`certs/certificate.pem` is public and in each binary; it is valid until November 2046. The private
key is only in the GitHub secret and in the backup of the developer who made it: it is never in the
repository or in Cloudflare. If the key is lost, no update can go to the binaries that have this
certificate. Then make a new pair, replace the certificate, and release a store build.

### Check before a store release

The release workflows stop when the binary does not have the update server, the channel, the
certificate, or the runtime version of its commit (`mobile-ota.ts verify-build`). A wrong value in a
released binary needs a new store build to correct, so also test an update before the store review
of the first version that uses this server, and after a change to `updates` in `app.json`:

1. Install the build from TestFlight and from the Play internal track.
2. Publish a small visible change with `--rollout 100`. Only the phones with this new build get it.
3. Open the app, leave it and come back after 15 minutes, or close and open it two times. Confirm
   the home header, the restart, the change, and the update ID in **Settings → About**.
4. Open a chat with a diagram, a PDF and an HTML page, to check the DOM components of the update.
5. Run `bun run mobile:ota:rollback -- --platform all` and confirm that the change goes away.

## OpenPanel product analytics

The app uses the official [`@openpanel/react-native` SDK](https://openpanel.dev/docs/sdks/react-native)
and `expo-application`, following the [React Native guide](https://openpanel.dev/guides/react-native-analytics).
The endpoint is fixed to `https://analytics.openbot.run/api`. No analytics credentials are committed.

### Production configuration

1. In the self-hosted OpenPanel dashboard, open the existing **Openbot** project used by desktop and the website.
   Do not create or select a separate **Openbot Mobile** project.
   Create a separate client for OpenBot Mobile with **write** access only. Copy its Client ID and
   Client Secret. Do not use an organization/root client or a client with read access.
2. In the Expo dashboard, open the **openbot** project → **Environment variables**, select the
   **production** environment, and add:

   | Variable | Value |
   | --- | --- |
   | `EXPO_PUBLIC_OPENPANEL_CLIENT_ID` | The mobile client's Client ID |
   | `EXPO_PUBLIC_OPENPANEL_CLIENT_SECRET` | The mobile client's write-only Client Secret |
   | `EXPO_PUBLIC_APP_ENV` | `production` |

   The production build profile also sets `EXPO_PUBLIC_APP_ENV=production`. Development and preview
   profiles set their own environment and never send events. Set the variable in the EAS environment
   too, so production OTA updates use the same gate. Keep the credentials out of development/preview.
3. Generate the next production native build through the usual approved release process. The new
   `expo-application` native dependency requires a new binary; do not send this change as an OTA
   update to a binary that lacks it. Build and deployment are separate operations, not part of setup.
4. In that build, leave **Settings → General → Privacy → Share product analytics** enabled.
   Before pairing, events stay in memory and do not appear in OpenPanel. Pair the phone.
   OpenPanel's Real-time view should then show `mobile_app_opened` and pairing events with
   `surface=mobile`, the account ID, and the email on its profile. Open a conversation and send
   a message. Confirm connection and message events, then disable the setting and confirm that new actions do not send events. Repeat on iOS and Android.

React Native requires a Client Secret according to OpenPanel's native SDK guide. In this direct
native integration it is an **embedded write credential**, not a confidential server secret.
Expo's `EXPO_PUBLIC_` values are visible in the shipped bundle. Use only a dedicated write client;
never embed a key for Export, Insights, Manage, or an OpenBot account/session. EAS visibility can hide
values in its UI but does not hide them in the app. See [OpenPanel client access levels](https://openpanel.dev/docs/api/authentication)
and [Expo environment variables](https://docs.expo.dev/guides/environment-variables/).

For a local production configuration, put the same variables in the ignored
`apps/mobile/.env.local`. Ordinary development mode still disables analytics. A missing Client ID,
missing Client Secret, non-production environment, or web runtime disables the client without
blocking the app. Tests replace native modules and the HTTP transport; they do not contact OpenPanel.

SDK 1.4.1 declares old peer ranges (`expo-application` 5–7 and `expo-constants` 14–18).
Expo SDK 58 uses the SDK number for these package versions. Keep the Expo-compatible versions
installed by `expo install`; do not downgrade them to silence that peer warning. Native verification
of both platforms is required before release.

### Event catalog

Every event has `surface=mobile`, `platform=ios|android`, `environment=production`,
`event_schema_version=9`, `app_version` and `build_number`. Operation outcomes use `result` and,
where available, `duration_ms`. Failure codes are fixed categories, never raw error text.

| Event | Meaning |
| --- | --- |
| `mobile_app_opened` | Cold start or return from background, with `signed_in`; iOS inactive overlays do not count as a new visit |
| `mobile_app_started` | From generation 7, once per cold start in the foreground: the milliseconds from the start of the JavaScript bundle load (React Native `performance.rnStartupTiming.startTime`; the native launch before it is not included) to the loaded first-screen settings (`preferences_ms`), the loaded session (`session_ms`) and the first screen without the splash cover (`content_ms`), with `signed_in`. Not sent when the app launched in the background or went to the background before the first screen, or above 10 minutes |
| `mobile_pairing_action` | Sign-in scanner opened, camera permission result, QR redemption result, scanner cancelled; `entry_point` is `qr` or `link` (a pairing link) |
| `mobile_connection_action` | Initial connection attempt, reconnection attempt, or connection lost; result, duration and bounded loading stage. From generation 5, the milliseconds from the start of the attempt to the Signal socket (`signal_socket_ms`), the Signal answer (`signal_ms`), the open data channels (`channels_ms`) and the host sign-in (`auth_ms`), when the attempt made a new peer connection; `route`, the candidate types and transports of the selected WebRTC path (for example `relay/tcp -> host/udp`; for a relay candidate, the transport from the phone to the relay); and `vpn` (`off`, `on`, `proxy` for a tunnel address in `198.18.0.0/15` as Clash-type proxy apps use, or `unknown`), also on `lost`. No address or VPN name is sent. From generation 6, `ticket_ms` (the account service answered the connection ticket), `bridge_ms` (the connection web view was ready, sent only when the attempt waited for it), `compatibility_ms` (the host answered the compatibility check) and, on the first attempt after the app started, `launch_ms` (from the start of the JavaScript bundle load, React Native `performance.rnStartupTiming.startTime`, to the start of the attempt; not sent above 10 minutes). From generation 8, `transport`: `native` when the app runtime managed the connection, `web_view` when it used the hidden connection web view. From generation 9, `route` can also be `websocket` for the encrypted WebSocket relay. Failed attempts include `failure_phase`. See the phases below. |
| `conversation_opened` | One visible-visit outcome and time to readable conversation, including cached/offline reads; failures when no readable conversation is available |
| `message_send` | Host receipt or failure, attachment count, reply flag, provider/model/reasoning metadata when known |
| `agent_input_action` | Submission of a structured prompt answer or an approval decision (`accept` or `decline`); no answer contents, command or path |
| `attachment_action` | Local file selection, upload, removal; result, count and coarse size bucket when known |
| `agent_action` | Create, update, duplicate or delete |
| `routine_action` | Create, update or delete, including enabling/disabling through update |
| `memory_action` | Create, update or delete |
| `search_action` | One summary when a search screen closes after using a query/filter; final result count, no query |
| `team_action` | Select, join or leave a server |
| `server_opened` | From generation 6, a switch to another server: `server_kind` (always `remote`), `connection_state` of the picked server at the pick (`unknown`, `connecting`, `online`, `offline` or `error`), `duration_ms` until its agent list shows while the server is online, `saved_ms` until its saved agent list shows while the server is not online yet (sent only when that came first), and `result` (`succeeded`, or `cancelled` when another server was picked first) |
| `conversation_action` | Pin/unpin or hide/unhide, including preference-save failures |
| `usage_viewed` | Open the agent Usage section or the server Usage page; `scope` is `agent` or `server` |
| `account_sign_out` | Sign-out result under the initiating account |
| `account_sign_in_started` | Email sign-in code request (also a resend); `method=email`, `result` is `code_sent` or `failed`, duration |
| `account_sign_in_completed` | Email sign-in code check; `method=email`, result, duration |
| `hosted_server_plans_action` | Hosted server plans sheet `viewed` and `closed`, or a server in setup opened (`setup_opened`); `entry_point` is `drawer` or `onboarding` when known. The mobile sheet has no purchase |
| `onboarding_step` | First-run `step` (`hello`, `server`, `agent`, `look`, `name`, `role`, `task`, `ready`) with `action` `viewed`, `next`, `back` or `skipped` |
| `onboarding_completed` | First run ended; `skipped` is true when the user skipped it |
| `notification_settings_action` | Notifications turned on or off, preview, thread replies or Live Activities switched (`enabled`), or the phone's permission prompt answered (`permission` is `granted`, `denied` or `undetermined`) |
| `live_activity_action` | The app started or ended a Live Activity or an Android Live Update; updates are not counted |
| `voice_conversation_action` | Voice mode `start`, or `end` with its duration and `turn_count`; `server_kind=remote` |
| `voice_turn` | One dictation session: result, listening time in `audio_duration_seconds`, time from stop to final text in `duration_ms`, and `transcription` (`local` or `cloud`) when known; no words |
| `agent_template_action` | Agent template install from a link; `action=installed`, `entry_point=deep_link`, result, duration |
| `analytics_preference_changed` | `enabled=false`, sent once before collection stops when the user turns analytics off; the app waits at most 2 seconds for it |

For a failed connection, `failure_phase` gives the step where the attempt stopped. The app uses the
error reference and the steps that finished. The `cause_code` field gives a fixed category for
the cause. For example, a timeout gives `timeout` and a refused sign-in gives `authentication`.
If the app cannot identify the cause, it sends `unknown`. It sends no error text or reference.

| Phase | Meaning |
| --- | --- |
| `before_signal` | The app did not finish setup or get a ticket. |
| `signal_socket` | The app tried to open the Signal socket. |
| `signal` | The app opened the socket but could not complete signaling. |
| `host_unavailable` | Signal reported that the host was unavailable. |
| `ice` | The app could not set up a WebRTC path. |
| `channels` | The app could not open the data channels. |
| `auth` | The app could not authenticate the connection. |
| `after_auth` | The app could not load the workspace after authentication, or lost a connection. |

Use a mobile activation funnel from open → successful QR redemption → successful connection →
conversation load or message send. Measure signed-in D1/D7 retention by OpenBot account ID. Eligible
pre-session events join that account after sign-in. Unclaimed and expired attempts are not sent, so
this funnel does not measure all abandoned pairing attempts.
A message receipt means the host accepted the message, not that the agent finished its work.
Connection retries are separate attempts; countdown ticks and background suspension are not failures.

The app does not emit host `system_turn_*` events again. Host lifecycle remains attributed to the
host owner and does not identify which client started the work. Analytics does not change Team API.

The local phone-wide preference is loaded before SDK creation. If it cannot be read, collection
stays off. Opt-out clears pending events and blocks later sends; it cannot retract a request already
sent. Account changes reset identity in order, and late results from an old account are discarded.
Error notifications and failed-action diagnostics use a persistent local queue. Other product
events still have no disk queue. Transport failures can lose those product events, and collection
never blocks product actions. Session replay, automatic screen capture, route IDs, QR values, tokens,
file names, contents, URLs and raw errors are excluded. The SDK's Android referrer and path metadata
are removed again at the final send filter. Account ID and normalized email identify the profile;
email is not an event property. The phone preference is independent of desktop/host analytics.

Pre-session events stay in memory for at most 30 minutes from the first buffered event, with a
limit of 100 events (the oldest is removed when full). Session creation sends eligible events once,
with their original timestamps, after identifying the account. Reconnects do not replay them.
Opt-out and process exit discard the buffer. Sign-out ends the previous account's operation scopes;
new signed-out activity can be claimed by the next sign-in. There is no disk queue.
Existing anonymous events already sent by older builds are not reassigned by this fix.
If mobile credentials belong to another project, replace both production variables with credentials
for a write-only client in **Openbot**, then ship a build or compatible update with those values.

Mobile schema generation 2 adds safe error diagnostics. Native error alerts and chat send errors
emit `notification_shown`; existing failed actions emit a separate `client_operation_failed`.
Only fixed cause, source, operation, and provider/model fields are sent. No alert text is sent.

Mobile schema generation 3 adds sign-in, hosted server plans, first-run, notification settings,
Live Activity, voice, agent template and opt-out events, `entry_point` on pairing, and `scope` on
`usage_viewed`. The generation comes from `ANALYTICS_GENERATIONS.mobile` in `@openbot/telemetry`.
The file queue holds at most 1,000 reports, 1 MiB, and seven days, and sends only after a local
write succeeds. Foreground and host reconnection trigger retries. Opt-out and account changes
clear this queue. See [the analytics contract](../../ANALYTICS.md#reliable-error-reports).
