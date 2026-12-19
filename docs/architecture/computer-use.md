# Computer Use and remote desktop

## Read selected text aloud

Turn on Read selected text aloud in Settings > Keyboard. Select text in an app and click
the speaker. The pop-up expands to show a waveform and a Stop reading button.
The waveform follows the speech volume. The pop-up contracts and closes when reading
stops. If you use Reduce Motion, the size changes without an animation.
You can scroll, move a window, select other text or switch apps or workspaces while OpenBot reads
the original text. The player stays in place. Drag the waveform to move it. Close
hides the player for the rest of the reading. The shortcut can still stop it.

Click the gear to open Read selected text aloud in Keyboard settings. The pop-up closes
and playback continues. You can change the shortcut, select one of ten local voices and
set the speed from 0.75× to 2×. A speed change takes effect immediately. A voice change
starts the current part again. A part can contain several short sentences.

The reader starts with the speed and local voice in Voice settings. When you change
either value, OpenBot saves both choices on this computer for selected text only.
The controls do not change how OpenBot reads chat replies.

You can also press Option+Shift+R on Mac or Alt+Shift+R on Windows
and Linux to start or stop reading. OpenBot saves this setting on the computer. It works
with a local or joined workspace. The active server has no role in the request.

The main process checks selection ranges and bounds with macOS Accessibility or Windows
UI Automation. On X11 it checks for changes to the primary selection and for text formats.
The pop-up appears near the selection or the pointer. It does not take focus.
On desktops that cannot place a window above other apps, use the shortcut. Some apps
do not expose the selected text or its position.

`DesktopShortcut` registers each global shortcut. Only the main window can configure
`SelectionSpeech`, request audio for an active reading, send its volume or report its end.
Only the current pop-up can send its width or an action for the visible state. It can
start or stop reading, open settings or close. It receives a state ID, the reading and
closing states, the position of the small pop-up inside the player and the volume
from the speech meter. It never receives the selected text or audio.
The main window stops sending levels when the pop-up closes.

Only a click on Read aloud or the global shortcut starts a text request. For a click,
the main process checks that the selection still matches the pop-up. OpenBot does not
simulate Copy or read the regular clipboard. You can select up to 100,000 characters
(measured in UTF-16 code units). For a longer selection, OpenBot asks you to select less text.
OpenBot masks secrets and detects the language. If the language is unsupported, the
reader stops and shows a message.
If the model is missing, OpenBot downloads and verifies Supertonic 3 before it sends the
text to the main window.

OpenBot starts playback as soon as the first part is ready. It groups short sentences
and divides long ones at punctuation or spaces where possible. It prepares one part at
a time until it has about 12 seconds of playback in the queue at the selected speed.
OpenBot shortens the silence at the start and end of each part. At 2× speed, the model
uses the same five denoising steps as the start of a voice reply. OpenBot discards the
audio for each part after playback.

Each `selectionSpeech.speak` request must have the active reading ID. The main process uses
the selected voice, the detected language and `VoiceSpeechService.speakLocal`. A voice
change cancels pending requests and assigns a new reading ID. The window discards
queued audio and uses the text that remains in memory.
The chat voice provider and voice server settings have no effect on the reader.
Stop reading or a second shortcut press cancels pending speech. Editing a shortcut leaves
the current reading active. The app stops reading and checking the selection when the
computer sleeps or the feature is off. On macOS and Windows it also stops on screen lock.

Run `bun scripts/selection-speech-e2e.ts --allow-mutations` with the development app open.
If both default shortcuts are free, add `--swap-shortcuts` to exchange the two global
shortcuts and check Reset all.
On a Mac with the local speech runtime, add `--mac-selection`.
The app needs Accessibility access. The test process needs permission
to send keyboard events. The test selects text in a separate test window. It checks the
pop-up, the waveform, the settings link, the shortcut, all stop controls, focus and the
clipboard change count. It scrolls the source, moves its window and changes the
selection while the original text plays. It changes the speed and voice during playback
and checks the saved choices after a reload. It starts and stops a 100,000-character selection, checks
that a longer selection does not play and reads a list of short lines to the end.
It mutes the test audio after the meter.
With `--cloud-replies`, the test selects ElevenLabs for replies. Use a development profile
without an ElevenLabs API key. The test restores the voice and shortcut settings and writes
`.openbot-build/selection-speech/report.json`.
Use `--service=test-client` for the joined desktop. The report then goes to
`.openbot-build/selection-speech-joined/report.json`.

Run `bun run test:voice-speech --fresh-model` to test the first download in a temporary
directory. The test changes the chat voice provider during the download and checks
that a second reading reuses the model.

## Ask about the screen

The desktop shortcut and menus start `ScreenAskWindowController` in the main process. It uses
`ScreenCapturer` to get one frame of the display under the pointer. This action does not start
the Computer Use driver or send input to the other app. Only the main frame of the current
selection window can take the image from the controller, and it can take it only once.
The selector uses native pixels for a frame of up to 8,847,360 pixels and a PNG up to 20 MiB.
Larger frames use the size limit of the screen capture tool.

The renderer finds flat areas and text lines in a smaller copy. A user can also draw, move, or
resize a rectangle. The renderer maps the rectangle to image pixels and rounds the edges inward.
The editor records marks in the coordinate system of the original picture. The preview and the
PNG use the same drawing code. Solid covers replace the pixels after the other marks. The thumbnail
comes from the finished PNG canvas. The first message includes the crop as a normal attachment.
Later questions use the same main chat without another capture.

The main renderer supplies the available agents and indicates which ones show their main chat.
When the Agent Dock can show the main chat on that display, it opens the chat. The dock uses
the attachment preview of the current server, including when you open the chat again.
An agent can appear in the dock for this chat without a change to the saved agents. A different
open chat, a side thread, a search result, or an unavailable dock keeps the reply in a floating
window. **Open main chat** shows the main thread in OpenBot.

The main renderer sends messages to the floating window from the first question onward. It uses
the delivery ID that the chat stores. If the main chat shows older messages, the renderer reads
the latest page separately. The main process checks the sender window and the chat target.
Closing the window ends the subscription. A server change closes the window and clears the draft.
A display change, screen lock, or sleep clears the draft and closes the window. If a send is in
progress, the window stays hidden until the send finishes. It then closes without opening the reply.
If the selector loses focus before the user presses Send, the window closes immediately. The main
process can restore only the question text for the same server and agent for 60 seconds.
If the selector loses focus during a send, the window stays hidden until delivery.
The desktop client uses the existing message and attachment operations on a joined server.

The default shortcut is Option+Space on Mac and Alt+Q on Windows and Linux.
The development app adds Shift to each default so that it can run alongside the installed app.

On a Mac, the first selection after Screen Recording access shows a centered card. It explains
which part of the screen the agent receives and lets the user change the shortcut. The user
can drag outside the card or choose **Select an area** to clear the center. The desktop profile records
that the card appeared only after the selector opens. A failed capture does not count.
The card stays hidden when the shortcut is off. Only the current selection window can
preview a shortcut. When it closes, the controller restores the workspace shortcut.
Settings > Keyboard uses the same recorder and device preferences as the other shortcuts.
The recorder pauses the global shortcut while it listens for keys. The main process accepts
only supported keys and modifiers. It builds the Electron accelerator itself. The renderer
saves a new shortcut after successful registration. Turning it off keeps the selected keys.
If the default screen shortcut is in use, **Reset all** keeps the current screen shortcut
and resets the other shortcuts.
The OpenBot icon in the Mac menu bar shows the active shortcut beside **Ask about the screen**.
The action also works with the shortcut off. It leaves the foreground app in place for capture.
When a remote user or an agent controls the computer, the stop actions stay at the top.

On macOS, Electron can register the same shortcut in several processes. Each OpenBot instance
therefore holds a nonblocking exclusive lock for its shortcut in the user’s temporary directory.
The empty file name contains a hash of the accelerator. The system releases the lock when the
file closes or the process exits. Other apps can still use the same shortcut on macOS.

To test a change, open an agent chat in a development profile and run
`bun scripts/screen-ask-shortcut-e2e.ts --allow-mutations`. The test restores the preferences.
On Mac, add `--menu-bar` to open the selector from the native menu with the shortcut off.
This check needs the menu bar icon, Accessibility access for the test process and Screen Recording
access for the app. It cancels the selection without saving or sending the image.
Use `--service=test-client` for the joined client. Add `--default-in-use` if a second instance
holds the default and the test client uses a custom shortcut. The test then checks that
Reset keeps the previous shortcut. Reports go to `.openbot-build/screen-ask-shortcut-<service>/`.

To check the crop and delivery, start `bun run dev:test-client` and select a test agent on the
local host. Run `bun scripts/screen-ask-e2e.ts --agent=<id> --allow-mutations` for the host.
Add `--service=test-client` to run it from the joined desktop. Each run sends two questions about
a generated calendar. It checks the dock preview, a drawn arrow, and all covered pixels in the saved image.
It also checks the cleanup of unused attachments after a retry and a rejected send.
It does not capture the desktop. The reports go to `.openbot-build/screen-ask-e2e/` and
`.openbot-build/screen-ask-joined-e2e/`.

## Computer Use

Computer Use is `cua-driver`, a third-party MIT binary, and OpenBot owns how it runs.
`cua-driver-runtime.ts` in the main process starts one long-lived `serve` daemon and holds it; each
provider CLI spawns its own short-lived `cua-driver mcp --socket` proxy against that daemon. All
screen capture, accessibility reads, and input posting happen inside the daemon, so the proxy's own
identity does not matter.

The daemon is spawned directly, and never through `open(1)` or `NSWorkspace`. macOS finds the
responsible process by walking up the launch chain, so a direct spawn puts OpenBot at the top of it
and the user grants Screen Recording and Accessibility to OpenBot rather than to somebody else's
helper. `CUA_DRIVER_EMBEDDED=1` tells the driver to stay on that path instead of relaunching itself
as its own application. Anything that launches the daemon another way breaks the attribution, which
is the reason the earlier Codex helper was replaced.

The daemon gets `CUA_DRIVER_RS_HOME` set to `cua-driver-home` in the OpenBot profile, also when the
user set it for a driver of their own. Without it, the daemon shares its history, skills, extensions
and release channel with a Cua Driver that the user installed. A Computer History preview turned on
there (`computer-history/admission.json`) makes the bundled daemon check that it is that install's
executable, and it exits with code 1 at each start (#24016). The `mcp` proxies keep their
environment: a new key in their entry changes the Codex tool fingerprint and replaces each stored
session once, and a proxy reads the admission file only when no daemon answers.

Startup calls `warmUp()`, which reads the state once and keeps the daemon only when both grants are
there. A user who granted them keeps the tools after a restart, and a remote request or a scheduled
task — neither of which opens a window — reaches them too. A user who granted nothing keeps no
process, and no prompt is raised either way: only using the driver asks for a grant. Every other
start is lazy, on a state read from the panel.

The control socket lives in the private per-user runtime directory, mode `0o700`, not in `/tmp`:
whoever reaches it can drive the whole desktop. It cannot live under `userData`, because
`sockaddr_un.sun_path` holds 104 bytes on macOS and an isolated development profile spends most of
them on the worktree hash. Windows uses a named pipe, which has no such limit; its name is random,
because Windows lets a second process add an instance to a name it can guess, and it is kept in the
profile so that it is random once rather than once per launch. The endpoint has to hold still: it
reaches each proxy as an argument, and the arguments are folded into the stored Codex tool
fingerprint, so a name that moves at each launch replaces every session after a restart. The command
has to hold still for the same reason: the packaged Linux build is an AppImage, whose resources are
mounted somewhere else at each launch, so there the proxies are given a link below the profile that
the runtime points at this run's driver.

One MCP entry reaches every provider. `CuaDriverRuntime.mcpServerConfig()` returns a config only
while the daemon runs, and `AgentService.enabledMcpServers()` appends it, which is the one function
Codex, Claude, and ACP all read. Two properties keep it there: the name is not in
`RESERVED_MCP_SERVER_NAMES`, which is a drop filter rather than a marker, and `workingDirectory`
stays empty, because ACP has no field for one, so an entry with one would vanish for ACP providers
with no error. Codex staleness needs no separate signal, because
`toolFingerprint` already folds the MCP entries and a changed fingerprint forces a replacement
session. `onMcpServerChanged` is what refreshes the agent runtimes, which deactivates every
stored provider session: the next turn starts a new one, which keeps the public thread and loses
what the provider held privately. OpenBot sends the event when the user starts or restarts the driver or
when the daemon stops unexpectedly. If the driver is available, the refresh waits for background
work to finish. If the driver is gone, the refresh takes effect at once. A permission change that
keeps the driver running does not change the tool set. Startup and shutdown do not send the event,
so OpenBot can resume stored sessions on the next start.

`capabilities.computerUse` is pushed by main from the daemon's own permission answer. It is no
longer probed from Codex `plugin/list`, which is why the capability now reports the same state for
every provider.

The driver is packaged, not downloaded on demand, so it is pinned in `native-runtime.lock.json` like
the other native runtimes rather than managed like a provider CLI. The pinned file list is an
allowlist: `scripts/install-cua-driver.ts` copies only the named paths and checks each digest, so an
upstream layout change fails the build instead of shipping a surprise file. Each installer carries
only its own target. On macOS `mac.signIgnore` keeps the vendor's Developer ID signature, because
re-signing under OpenBot's inherited entitlements would drop the Automation entitlement the driver
needs. A packaged build reads the copy under `resources/cua-driver` and nothing else, because the release
is pinned and signed against that build and an environment variable must not decide which program
drives the user's desktop; a release without the binary reports no driver. In a checkout
`resolveCuaDriver` also reads an override, an install directory and `PATH`, so a developer can point
`OPENBOT_CUA_DRIVER_PATH` at another build.

OpenBot draws the agent cursor in its own per-display overlays for every display layout. The
runtime starts `serve` with `--no-overlay`. The driver's overlay covers only the main display and
cannot follow a display connected after startup. Keeping cursor ownership in OpenBot lets the
highlight controller add, resize, and remove display overlays without restarting the daemon or
changing provider sessions. The tap removes the driver's own cursor tools (`move_cursor`,
`set_agent_cursor_*` and `get_agent_cursor_state`) from the tool list: with `--no-overlay` they
change nothing on the screen, and on macOS they refuse. `move_cursor` also offers several driver
cursors (`cursor_id`), which OpenBot does not draw, and a desktop scope that moves the user's real
pointer. An agent that the user asked to show more cursors used both and took the user's pointer
(#19198). OpenBot draws its one cursor at each `click` and `scroll`. A `click` or a `scroll` aimed at a window names a pixel of that window's last
`get_window_state` screenshot, not a desktop point. The tap keeps the `screenshot_width` of each
window from that answer and saves it with the point when the click passes. The cursor goes to the
window's top-left corner plus the point times the window width divided by that screenshot width,
as the driver computes it. A click that OpenBot cannot place (no `window_id`, a point in a `zoom`
image, or no screenshot width yet) removes the cursor. A window that is not in `list_windows` gets
no cursor.
The driver tells agents to act through `run_steps`, which runs its steps inside the daemon, so the
tap reads the steps of that call in order, each as its own call. A step without a window gets the
window of the batch or of the last step that named one, as in the driver. A step that names its
window only by `app` or `window` title removes the cursor, because only the driver resolves it.
The driver skips the reads between the steps of a batch and does one read at the end. The tap keeps
the `screenshot_width` of that end read (`observation.state` in the answer) as of a direct read.

OpenBot draws no overlay when it runs as a native Wayland app (`--ozone-platform=wayland`), because
Wayland does not let an app keep a window above other apps or out of the dock (#9655), or on niri
(`x11OverlaysShow`). Then, when agents share the user's display and the driver uses its native
Wayland routes, OpenBot asks the compositor for `zwlr_layer_shell_v1` at startup. When the
compositor has it (Hyprland, Sway, labwc, KWin), the runtime starts `serve` without `--no-overlay`
and the driver draws the cursor on a layer-shell surface on each output (#20933). The driver never
starts its X11 overlay while `WAYLAND_DISPLAY` is set. This cursor has the driver's look, and no rim
marks the window. The compositor draws it into the outputs, so desktop captures show it. The cursor
tools, `move_cursor` included, stay hidden: the driver draws the cursor at each `click` and
`scroll`. When the compositor does not have it, as on GNOME, or the request fails, `serve` keeps
`--no-overlay`, and the agent instructions say that no cursor shows, so that the agent tells the
user in one plain sentence. The driver's GNOME Shell helper is not used, so the instructions always
match the screen.

The rim (`chooseTarget` in `computer-use-target-window.ts`) marks only a window that the agent
named in the past 60 s: the `window_id` of its last call, or the top window under its last desktop
point (a desktop-scope click), which is the window that the driver clicks. When
that window is too small to mark, such as a menu, or the call named only a `pid`, the rim marks the
only window of that app, or the window that it marked before when the app has more windows. A
desktop point over no window, or over an OpenBot window, takes the rim down, as does a call that
names its window only by `app` or `window` title, because only the driver resolves it. When the agent names
nothing, as with the driver's `browser_*`
tools, which name only a tab, the rim stays on the window that it marked before, while the driver
session is live. When the agent has named no window yet, no rim shows. OpenBot never marks the
front window as a guess: on a shared desktop that is often the user's own window, also on another
display (#17288).

### Signed-in Chrome profiles

Open the Chrome window for the account and tell the agent which window or account to use.
The OpenBot browser stays the default for other sites. The Chrome extension keeps its own
tab sharing and approval rules.

**Use signed-in browser profiles** in Settings > Computer Use is on by default. Only the main
window on the computer that runs Chrome can change it. The main process saves the choice in
`cua-driver-home/openbot-browser-profile-access.json`. A missing file uses the default.
An unreadable or invalid file gives no access. Each change restarts the driver. Only a new
daemon can receive the `--grant existing-profile` option. The driver stays in standard mode.
A restart closes active Computer Use connections. The provider receives the usual tool refresh
to reconnect its MCP proxy.

The grant applies to all agents with Computer Use on this computer, including an agent that
the user lets operate this computer through `user_computer`. A joined server cannot change the
switch. The agent uses `get_browser_state` and follows the driver's setup request for
`browser_prepare` with the same process, window and session and the `existing_profile` strategy.
On a shared computer, this call can use up to 60 seconds of unused approval time in addition
to the usual 90 seconds. The host deadline stays the same.
The driver can enable remote debugging in Chrome. It checks which process owns the connection.
The agent must stop on refusal. Turning the switch off closes the connection and prevents a new
attachment. It does not sign the user out.

On macOS, run `bun run prepare:cua-driver` and `bun scripts/computer-use-chrome-e2e.ts`.
The check opens a temporary Chrome profile with a local test sign-in. It checks refusal, access,
persistence and revocation. Add `--allow-mutations` to let the driver enable remote debugging
in the test window. The report is `.openbot-build/computer-use-chrome/report.json`.

### One session for each agent

Each agent gets its own MCP configuration (`mcpServerConfig(agentId)`) and its own tap socket
(`tap-<first 12 hex of sha256(agentId)>.sock`), so the tap knows which agent sends each call.
`computerUseSessions()` lists the agents with a call in the past 60 s. `onComputerUseSessionsChanged`
tells the listeners when an agent starts or ends a session.

`chooseTargets` gives one rim and one cursor to each active session, newest first, up to
`COMPUTER_USE_HIGHLIGHT_LIMIT` (8). It reads `list_windows` once for all sessions, so 100 agents
cost one read. The highlight event sends a list of placements, each with the agent ID as `id`. When
no agent session is known (a provider that uses the shared configuration), the old single rim of
`chooseTarget` shows.

Each placement of an agent session also has `agent`: the agent name and its avatar head color
(`avatarHeadColor`, `#rrggbb`). The preload refuses a placement whose color is not `#rrggbb`, so the
value is safe in a CSS variable. When 2 or more placements have an agent, the overlay draws each rim
in the agent color (#18681). A `click`, `type_text` or other action on an `element_token` moves no pointer.
For it, the tap keeps the pid, `window_id`, scope (`query`, `max_depth`, `max_elements`) and row
roles of each `get_window_state` answer, keyed by driver session and snapshot id (at most 64). Then
it reads the same window again in its own driver session `openbot-agent-cursor`, with
`tree_format: "elements"`, so the agent's snapshot stays valid. When the row has the same role, the
cursor goes to the center of the element frame. The tap reads only the newest element, and a click
at a point that comes after it wins. While an agent has no cursor, its name shows in the top right corner of its rim instead. The rim clip
also hides this name under a window that covers the target. One agent keeps the accent color on its
rim and shows no name there. The cursor always looks like the agent cursor of the screen ask
selection: the same arrow image in the agent color (`agentPointerImage`), and the agent name in a tag
18 px below and to the right of the tip, which goes to the other side near a screen edge.

The cursor moves on a minimum-jerk path with a small bow (`agent-cursor-motion.ts`). The time of a
move grows with the log of its distance (Fitts' law), from 160 ms to 950 ms. When the target changes
during a move, the next move starts with the current speed and direction, so the cursor turns and
does not stop. The overlay draws the cursor relative to its window rim, so it moves with a window
that the user drags and does not start a new move. When the cursor goes, it fades out at its last
place. When it comes back, it moves from that place. A small ring in the agent color shows a press:
a `click` or an element action, not `move_cursor` or `scroll`. The tap time of the press goes to the
overlay as `pressedAt`, so a second click at the same point shows a second ring, and a ring after a
move shows only when the cursor arrives. With reduced motion, the cursor jumps and shows no ring.

The agent works in the background, so the target window is often under a window of the user. The
cursor uses the same `covered` areas as the rim as holes in its clip path, so it does not draw over a
window that covers the target. The agent instructions tell the agent to work in the background and
to call `bring_to_front` or `set_window_frame` only when the task needs it. The `background_unavailable`
rule already limits `delivery_mode foreground`. Element actions also reach covered and minimized
windows. The rule is short because `check:agent-context` holds the instruction bytes at their
baseline.

The highlight controller sends the placements to an overlay when they change, and again each second
(`RESEND_AFTER_MS`), so an overlay page that loads again gets them. It reads
`list_windows` every 33 ms while the placements change, and every 100 ms after 1 s with no change. Each
tool call of an agent wakes it at once, so a click does not wait for the slower poll.
`scripts/computer-use-cursor-motion-e2e.ts` measures these rules on the `AgentCursorMotion` story,
with a covering "Mail" window, and writes its report to
`.openbot-build/computer-use-cursor-motion-e2e/`.

The driver lets only one `type_text` at a time into one app process. It refuses a second one at once
with `input_busy`, also when two agents type into two windows of the same app, and the model must
then try again. A `type_text` that names only an `element_token` has no pid in the request, so the
tap sends all `type_text` calls, also those in `run_steps`, one at a time across the agents. A
`type_text` waits until the previous one has its answer, then the tap sends it. The calls after it on
the same connection wait with it, so their order stays the same. Typing takes about 1 s, so the wait
is short. A wait ends after 30 s (`TYPING_WAIT_MAX_MS`): then the tap sends the call, and the driver can
refuse it with `input_busy` as before. When the agent that waits is stopped, its call gets the stopped
answer at once. `bun run test:computer-use-shared-app-typing` (macOS, Accessibility, TextEdit) types from
two agents into two TextEdit documents at the same time, through the tap and straight to the driver.

The tray or menu bar menu shows a "Computer Use" heading and a "Stop <agent name>" item for each
active session, up to `COMPUTER_USE_TRAY_LIMIT` (10). The other sessions go in a "More agents"
submenu. "Stop all Computer Use" shows when 2 or more agents work. The tray stays while a session is
active, also when the app does not keep running in the background.

A stop (`stopAgentComputerUse`) does not stop the turn and does not reset the agent or its thread.
The tap sends `session_end` for the agent's driver sessions on a separate connection, and keeps the
proxy's sockets open: when the tap closes them, the proxy stops and the provider gets
"Not connected". Each later tool call of that agent gets a local refusal
(`error.computerUse.stoppedByUser`) in answer order, and does not reach the driver. The agent
reads the refusal and continues without Computer Use. The tap follows the agent's running threads
from the `turn-started` and `turn-completed` events. A stop applies to the threads that run at the
time of the stop, and ends when the last of them completes without a continuation. A driver restart keeps the stop in effect.
Another thread of the same agent that ends does not end the stop. When the agent runs no turn, a stop does nothing,
so a late menu click cannot refuse the next turn. When the stop ends, at the
agent's next tool call, the tap first sends `start_session` with the old session ID on the proxy's
connection, which revives the session, and drops that answer. A `session_begin` from another
connection does not revive it.

When the user turns off Computer Use in the agent's settings, `AgentService` sends the same stop
(`stopComputerUse`), so a running turn loses Computer Use at once. The next turn starts without
the Computer Use server. Turning Computer Use on again during that turn does not end the stop.
`bun run test:computer-use-side-thread` checks that only a change from on to off sends the stop.

A stop stays on the host. A joined server's agent uses the server's display, which the client user
does not see. The chat Stop of the client already stops that turn through the Team API. A client
tray item would need a new Team API capability for a display that the client does not show.

On macOS, drivers 0.52.9 to 0.73.7 keep no screenshot frame after a read that ends in
`ax_window_unresolved`: the window exists, but no accessibility window claims it, as with Premiere
Pro. Every pixel action on that window is then refused as `window_never_read`, also in the
foreground, and a new full read does the same again (#14480, upstream trycua/cua#6755). A
screenshot-only read (`include_accessibility_tree: false`, `include_screenshot: true`) has no
accessibility result to fail, so the driver keeps its frame. The agent instructions name that read
on macOS. When a driver release with trycua/cua#8117 is pinned, the rule can go.

Drivers 0.52.9 to 0.73.7 read an empty `screenshot_out_file` as a file path: `get_window_state` then takes a
screenshot also with `include_screenshot: false`, fails to write the PNG to `""`, and fails the
whole read, accessibility tree included (#18369). Some models send `""` for each optional string. So
the tap reads every request line on every platform and removes `screenshot_out_file` when it is
exactly `""`, from a direct `get_window_state` call, from each `get_window_state` step of a
`run_steps` call, and from its `observe`. A line without that empty field goes to the driver as it
is. When a driver release reads an empty path as no path, the rewrite can go.

On a Linux desktop where the driver uses its X11 routes (an X11 session, or XWayland without
`CUA_DRIVER_RS_ENABLE_WAYLAND`) and no separate agent display is set, the tap sends every input
call in the foreground. Background input on X11 adds an XInput2 master pointer and keyboard that
drivers 0.52.9 to 0.73.7 keep until the X server exits, and while it exists Chromium and Electron windows,
OpenBot included, get no keys from the user's keyboard (#15359, upstream trycua/cua#7930). The tap
reads which tools take `delivery_mode` from the tool list, sets `delivery_mode: "foreground"` on
calls to those tools and on each `run_steps` step that names a mode, and leaves a request line that
it cannot parse, or that is too long, unchanged. It also removes `parallel_mouse_drag` from the
tool list, because that tool has no foreground route on X11. The agent instructions on that desktop
say that the app comes to the front for each action. `scripts/cua-driver-foreground-input-e2e.ts`
runs the real driver behind the tap on Xvfb and checks that typed text reaches an Electron window
and that no extra master device appears. When a driver release fixes trycua/cua#7930, the rewrite
can go.

iPhone Mirroring (`com.apple.ScreenContinuity`) drops the window routes of drivers 0.52.9 to 0.73.7 on macOS 26,
and the driver answers `unverifiable` (#14837). A background click stamps the screen point, which
the mirror does not map to the phone (upstream trycua/cua#4920; #5492 changes this only on macOS 27).
A foreground window click is posted to the pid, and the mirror takes no pid-posted tap. Only the
desktop scope reaches it: a click and a scroll at a `get_desktop_state` point go through the global
HID queue, and a scroll first posts real `MouseMoved` events at the point. So the macOS agent
instructions name the desktop scope for iPhone Mirroring, with `bring_to_front` before each click
or scroll, because desktop input goes to the window in front. `get_desktop_state` captures only the
main display, so the agent first moves a mirror on another display there. The mirror samples
HID report state and misses a press shorter than one report, so the daemon gets
`CUA_DRIVER_CLICK_GAP_MS=60` on macOS, in place of the driver's 28 ms. oh-my-pi holds 60 ms and
mirroir-mcp 50 ms for the same reason. A longer hold also suits an `NSButton` tracking loop, which
the driver's own note says can miss a shorter one. When a driver release fixes the window routes,
the rule can go.

### Agents of a joined server

An agent of a joined server can use Computer Use on the member's desktop through `user_computer`
(`client-computer-use-v1`, see [Agents on the member's computer](integrations.md#agents-on-the-members-computer)).
`RemoteComputerUse` (`src/main/client-computer-use.ts`) opens one driver client for each server agent,
on the tap socket of the session ID `remote:<serverId>:<agentId>`
(`CuaDriverRuntime.computerUseAddress`). The tap thus lists it with the local sessions, and the rim,
the cursor, the press rings and the name tag work the same. The name and the color come from the
command; the highlight and the tray read them with `label`. A remote session also keeps the display
awake while it is active. Stop in the tray ends the session and the next call asks again.

### Agent display on a server

A self-hosted server and the container start two Xvfb displays, and name the agent display in
`OPENBOT_AGENT_DISPLAY`. The agent display has a white root (Xvfb `-wr`), because remote desktop
shows a black root as if no video came. `xsetroot` gives it an arrow pointer, because the default
"×" of an empty display looks like an error, and `-noreset` keeps the arrow.

`scripts/hosting/openbot-desktop` starts Openbox on the agent display, with the configuration and
the flat light theme in `scripts/hosting/desktop/`. Before Openbox starts, `hsetroot` draws the
background: the dark color of the app (`#1a1a1a`) with the OpenBot logo (`desktop/openbot-logo.png`,
the lilac logo with a light name from `@openbot/brand`) in the center, at each display size. Without
`hsetroot`, the white root stays, because a dark screen with no logo looks like no video.

Windows get title bars, and a click focuses and raises a window. A right-click on the empty screen or
on a title bar opens a menu: Terminal (`lxterminal`), Files (`pcmanfm`) and the open windows. A
maximized window thus does not hide the menu. Openbox takes only Alt+Tab, Alt+Shift+Tab and Alt+F4;
all other keys and mouse actions go to the window, so Computer Use input arrives as before. The
configuration has one desktop and no iconify action, so nothing moves the windows of an agent out of
view. The script starts Openbox again when it stops, and exits when the display stops or when
Openbox fails 5 times in a row. When the `openbox` package is missing, it does nothing, so a server
with the old package list keeps the bare display.

Programs from the menu run as the service user, as the agents do, so the Terminal item gives a shell
as that user. Remote control of a computer gives this control on a desktop host too, and only the
roles that the owner permits in Server settings › Remote desktop can use input on the display.
Openbox and the menu programs get the OOM value (500) and the nice value (10) of agent processes, so
a build in that terminal does not take memory or CPU from main. The menu labels are in the Openbox
configuration and are not translated.

A boat hosted server names its desktop `:0`, and OpenBot
runs on an Xvfb display. Electron keeps its own `DISPLAY`: the built-in browser draws its tabs in
the OpenBot window, and under Xvfb a hidden view gives no capture and no clicks, so OpenBot cannot
only hide its window. On Linux, `agent-display.ts` sets `DISPLAY` to the agent display for the
driver daemon, for Sunshine, and in `agentEnvironment` for every agent process. The driver and
Sunshine open the display that `DISPLAY` names, so a screenshot, an input event and the remote
desktop stream all use the agent display, and a program that an agent starts opens there. The
per-display overlays are OpenBot windows, so with an agent display they are not started: nothing
draws the agent cursor or the rim there. `capture_screen` and `list_capture_sources` use Electron's
`desktopCapturer`, which sees only the OpenBot display, so with an agent display they are not
available, and agents take screenshots with the driver.

`openbot.service` holds the Xvfb displays too, and a stop signals each process of the unit at the
same time. An Xvfb that stops first ends OpenBot before it closes its database. So the unit's
`ExecStop` runs `openbot-hosted-server --stop`: it sends `SIGTERM` to OpenBot only, whose PID the
script writes to `$XDG_RUNTIME_DIR/openbot.pid`, and waits for it. Then it waits at most 10 s for
the main process of the unit, so that `xvfb-run` completes its `xauth remove`. An `xauth` that the
stop signal ended left the `~/.Xauthority-c` lock, and each later start failed after 20 to 40 s.
The start also removes these lock files when no `xauth` of the user runs. The container does not
need this: tini signals only OpenBot.

Because the driver draws no cursor, its motion styles do not apply. The renderer plays the driver's
`adaptive` style itself (`agent-cursor-motion.ts`, a port of the driver's `trajectory.rs`): a Fitts
min-jerk glide with a gentle bow, as "Cursor motion" above says. The tap delays only a `type_text` that waits for another
one, so the cursor shows where an action went, from 160 ms to about 950 ms after the driver acts. The workflow builder
cursor uses the same planner.

On macOS the daemon gets `CUA_DRIVER_KEEP_DISPLAY_AWAKE=0`, and OpenBot keeps the display awake
itself. The tap starts before the daemon, and the daemon gets the variable only when the tap listens:
without the tap, provider calls go to the daemon directly and OpenBot cannot see them, so the
driver's guard stays on. The driver's own guard holds `PreventUserIdleDisplaySleep` until 600 s after the last tool
call, and `end_session` counts as a call, so the display stayed on for up to 10 minutes after the
agent stopped, against the user's display sleep setting. The tap reports each provider tool call.
`ComputerUseDisplayAwake` (`computer-use-display-awake.ts`) then runs `/usr/bin/caffeinate -d -w
<OpenBot pid>`, the same assertion, from each call. It does not use Electron's `powerSaveBlocker`:
Electron keeps one blocker type for the app, and `prevent-display-sleep` replaces the
`prevent-app-suspension` blocker of Keep this computer awake. With only the display assertion and
the display already off, macOS can idle-sleep and drop remote connections (#20518). `-w` ends the
child when OpenBot exits. When the child ends early, the next call starts a new one. A `turn-completed` event
without `continues` releases it when no turn runs, so the hold stays between the turns of one task, and it is always released 600 s after the last call, as the driver's
guard was. A call outside a turn, such as background provider work, thus keeps the driver's hold
time, and the display never stays on longer than before. The guard exists because display sleep locks the
session, and a locked session gives Computer Use no windows and no input. OpenBot's own
`list_windows` reads for the highlight go to the daemon socket, not to the tap, so they take no hold.

Every copy OpenBot starts gets `CUA_DRIVER_RS_TELEMETRY_ENABLED=0` and
`CUA_DRIVER_RS_UPDATE_CHECK=0`. OpenBot ships the driver, so its vendor analytics are not something
a user chose, and OpenBot pins the version, so a release check could only offer an update OpenBot
would refuse.

The tap also hides `install_extension` and `parse_visual_regions` from the tool list (#22739). The
driver offers them in every build, but the perception extension installs only from a catalog that
Cua signs, and Cua publishes none. OpenBot ships no catalog, so both tools always fail, and an agent
that saw them used a step on them. When OpenBot ships a signed catalog with the pinned driver, the
two tools can show again.

## Remote desktop permission checks and live tests

`RemoteScreenGateway` owns setup checks and live-test session ownership. The optional
`remote-desktop-setup` Team API capability uses separate v4 adapter routes; released codecs remain unchanged.
Diagnostics contain host/account names and permission results and travel only to an authenticated member.
They do not include Sunshine credentials or screen content. The renderer opens macOS settings only through
fixed local IPC actions.

Sunshine checks its own macOS permissions and hosts the temporary native test panel. During a test, native
input is restricted to that panel and tagged for the test. The panel requires both the test tag and the
Sunshine process ID before recording a click or keyboard result. The gateway rejects additional sessions
and display switches during a test and closes the panel when its owning stream disconnects. It does not
interrupt another member's session to start a test.

Local tests use a temporary HTTP listener bound to `127.0.0.1`, without publishing the host or requiring an account. The same single-use viewer grant and cookie checks protect it. The gateway owns the listener and closes it with the test session; its lease expires after three minutes. Local test IPC can address only sessions created for this purpose.

A local video-only test can run without native diagnostics. Its viewer iframe is inert and excluded from keyboard focus; it does not start a native input test or report input success. Local loopback test cookies use HttpOnly, Secure and SameSite=None so the embedded viewer works across the app origin.

A paste in the viewer puts the member's text on the host's clipboard, and then presses the host's
paste keys. Moonlight sends Cmd+V or Ctrl+V as keys and cancels them, so the browser fires no paste
event and the host pastes its own clipboard. The gateway adds `openbot-paste.js` to Moonlight's
`stream.html`. The script keeps the member's paste key from Moonlight, reads the paste event, and
posts the text to `moonlight/openbot-clipboard`. Both routes are under `moonlight/` because the
released Team API adapters forward only that family of viewer routes. The same viewer cookie or
WebRTC session check protects them, and the clipboard route refuses a request from another site.
At the paste event, the script presses the host's paste modifier, Cmd for a macOS host or Ctrl for
other hosts, and releases the member's other held modifiers except Shift. A Win or Super key
released with no key between would open the host's Start menu or Activities. After the upload, the
script presses V. Text that the host
already has from an earlier paste is not sent again, so a copy made on the host stays on its
clipboard. A host with no clipboard writer serves neither route.

The same script watches the stream. Moonlight's viewer says "connected" when the video track
arrives, before a frame, and neither Moonlight Web nor Sunshine can lower the rate during a stream.
On a connection slower than the stream, each lost frame makes the streamer wait for a full frame,
which the connection loses again, so the picture stays black or frozen (#11271). The script counts
the frames that the browser decodes (`framesDecoded` of Moonlight's peer connection). Sunshine
sends at least half the frame rate, also for a still screen, so no frame for 20 s is a stall, or
60 s before the first frame, as the viewer's own stream check waits. The script judges only while
the page shows, a peer connection is up, and the browser reports video. It then reports `error`
with a text that says the connection is too slow, and `connected` again when frames come back.
When Moonlight already reported its own error, such as for a host that stopped, the script stays
quiet, so that text stays and the quality does not change. In the desktop app and the browser, a
stall also sets Moonlight's `bitrate` and `fps` to the phone app's Data saver values (3 Mbit/s,
30 fps) for the streams of that server in the next 24 hours, so Retry shows a picture. The key holds
the server ID, because one viewer origin shows all joined servers. The phone app keeps the quality
from its menu. A Windows host lets Sunshine pick a hardware encoder, and some hardware encoders
(AMD AMF on some drivers) pass Sunshine's start probe but never send a frame that the viewer can
decode (#14210). When no frame came before the stall, the viewer is the only session of a Windows
host, and that host does not use the software encoder yet, the text says that the next connection
uses a different video setting, and the script sends `noPicture` with the `error` report. The host
then writes the `sunshine-software-encoder` marker, with an expiry 7 days later, in the runtime
state folder. Retry closes the only session, so the runtime stops, and the next Sunshine start
writes `encoder = software`. The expiry lets a host go back to the hardware encoder after a false
alarm, such as a slow link, or after a driver update. With more than one session, the host does not
change the encoder: another member may see a picture, and Sunshine does not restart for them.
`scripts/remote-desktop-no-picture-e2e.ts` checks this through the real gateway in a browser. The
host serves this script also when it has no clipboard writer, but then without
the paste part.

The same script also keeps keys from staying down on the host when the viewer runs on a Mac or an
iPad (#3766). macOS browsers often send no `keyup` for a key that is released while Cmd is held.
Moonlight then keeps the key down, and Sunshine repeats it 25 times each second until another key
goes down. The script sends a key pressed with Cmd as a tap: Moonlight gets the real `keydown`, and
then a `keyup` at the next task. When Cmd is released, the script releases each other key that it
still sees as held. When a held key goes down again without `repeat`, the script releases it
first, so the new press reaches the host. A held Cmd shortcut still repeats, because each browser
repeat is another tap. The script reads only trusted events and runs after the paste part, so the
paste key keeps its path. Other viewers do not change.

On Linux, the gateway accepts only an X11 session (`DISPLAY` set, no `WAYLAND_DISPLAY`, and
`XDG_SESSION_TYPE` not `wayland`). Sunshine then runs with X11 capture and software encoding, and
sends input through XTest, so a hosted server under Xvfb needs no uinput device and no extra
capability. On a server with an agent display, Sunshine runs on that display (see
[Agent display on a server](#agent-display-on-a-server)). Linux has no permission checks: an X11 session is ready.

### Host controls

The host owner chooses in Server settings › Remote desktop which roles may start a session
(`owner`, `admins` or `members`; `members` by default) and whether the person at the computer must
allow each session. The section shows for the local server on every platform; the client setup
steps in it stay macOS only. `remote-control-policy-store.ts` keeps both settings in a JSON file in
userData, as the Private network setting does. The route checks the role on `sessions`, `setup`,
`test` and `display`: a new display restarts every open stream.

`remote-control-question.ts` asks with a sheet on the main window. A request is refused when
nobody allows it in 30 s, when a revoke or Stop all ends it, or when a client on a direct HTTP
connection drops it. A WebRTC client has no cancel frame, so its question stays until an answer or
the 30 s end. A released desktop client on direct HTTP stops waiting after 15 s. After Allow, the
runtime can take seconds to start; a revoke or Stop all in that time also refuses the request. A
host with no window refuses every session while the question is on. Both refusals are a 403 with a
localized message and no code: every released protocol rejects an error code it does not know.

The gateway's audit events show the sign: a notification at the first stream of a remote session,
and the tray item with the member's name and **Stop all remote control** while the session exists.
A session with no viewer stream for 60 s ends, so a client that leaves without a close does not
keep its slot. The 60 s start again at each viewer request, so a slow first load, a display switch
or a short reconnect keeps the session. A local test session does not count.

An extra server on the same computer (`local-server-child.ts`) runs its own gateway with its own
policy file and no question, tray or notification. Its members are not covered by the desktop's
settings.

### Remote desktop on the phone

The mobile app shows the host's own Moonlight Web viewer, as the desktop app does
(`apps/mobile/src/features/remote-desktop`). The viewer is code from the host, so it runs in a
plain `react-native-webview`, not in an Expo DOM component: the web view has no `onMessage`, loads
only its loopback address, and cannot call the app. The app calls the page with `injectJavaScript`.

- `modules/remote-viewer-proxy` is a native HTTP and WebSocket server on `127.0.0.1` (Swift and
  Kotlin). It answers 404 to a path without the session's random token and reads only HTTP and
  WebSocket frames. `viewer-proxy.ts` sends each request to the host as a Team API request, and
  rewrites `/v1/remote-screen` in HTML and JavaScript as `RemoteViewerProxy` does on desktop. It
  takes only the routes of its own session.
- The viewer's signaling socket goes over the peer's desktop channel. The hidden peer page
  (`remote-desktop-relay.ts`) relays it with the `remote-stream-v1` frames; the browser live view
  reads the same channel and leaves frames of other streams alone.
- The proxy reads the viewer's `viewer-state` reports on their way to the host, so the screen
  knows when the first frame arrives (the desktop's 60 s limit) and whether the video is direct or
  relayed. A failure report does not close the page: after a display change the host closes the
  stream socket with 4410, and the viewer loads again by itself. During a display change the screen
  says "Switching to <display>…" and keeps the old stream's end report. It shows that report, or a
  switch failure, only when the new stream shows no picture within 30 s.
- The app's page script sets Moonlight's `mlSettings` before the page starts: H.264, a stream no
  wider than 1920 px (Fast, 120 fps, 20 Mbit/s; Smooth, 60 fps, 10 Mbit/s) or 1280 px (Data saver,
  30 fps, 3 Mbit/s), and Moonlight's `mouseRelative` (Trackpad mode) or `pointAndDrag` touch mode.
  Sunshine on macOS captures no faster than the display, so Fast sends more frames only from a
  display of 120 Hz or more. The script also puts the app's background in place of Moonlight's blue
  page, which is a `body::before` layer, and hides Moonlight's stats overlay.
- Connection stats is a sheet. While it is open, the page posts Moonlight's stats once a second to
  `moonlight/openbot-phone-stats`. The proxy answers that one path itself and sends it to no host,
  so the page gets no other way to reach the app. Moonlight's WebRTC values named "…Ms" are running
  totals in seconds, so the sheet shows the time per frame from the change between two samples. Copy
  in the sheet's header copies the shown values and Moonlight's raw values.
  OpenBot's patch hides Moonlight's sidebar, so the app adds a key bar above the phone keyboard.
- Typing sends `keydown` and `keyup` of a US keyboard to the document, as the paste script does.
  Sunshine on macOS does not type text ("Unicode input not yet implemented for MacOS"), so only a
  character with no key goes through Moonlight's `sendText`, which Windows and Linux hosts type.
- Zoom is a transform of Moonlight's `.video-stream` element. That element is `position: fixed`, so
  a transform of a parent would move it out of view. Moonlight's page animates every transform for
  0.25 s, so the script turns off the video's transition: each pan step reads the video's place,
  and a place in mid-animation made the view drift. Moonlight maps a touch through the video's
  bounding box, so a touch lands where the finger is.
- Trackpad mode is Moonlight's `localCursor` touch mode: the finger moves the pointer as on a
  trackpad, and Moonlight sends the pointer's position, so the page knows it. While zoomed in, the
  view follows the pointer when the pointer moves near an edge or under the app's bars. A view that
  the fingers moved away from the pointer stays there until the pointer moves. Moonlight's own pointer drawing is hidden, because
  the computer's pointer is in the video. A pinch zooms and moves the view with the fingers; three
  fingers move the view. For a gesture that the view takes, the script calls Moonlight's
  `onTouchCancel`, so a finger that Moonlight saw first does not click. At any zoom, a two-finger
  drag scrolls the computer and a two-finger tap right-clicks.
- Before a session the phone asks for Face ID, Touch ID or the phone unlock. It ends the session
  when the app leaves the foreground, covers the screen in the app switcher, keeps the phone awake,
  and sets `FLAG_SECURE` on Android.

### Codex tool approvals

Codex saves an “Always allow” tool decision only when the MCP server is in a file-backed
configuration layer. A thread configuration alone does not satisfy this check. Before starting or
resuming a thread with Computer Use, OpenBot registers `computer_use` in the Codex user
configuration through `config/batchWrite`. The new entry contains only a placeholder command
(`openbot-mcp`) and `enabled = false`. The write uses the user layer's version, and an existing entry is left unchanged.
OpenBot does not save the driver socket, environment, or credentials in that entry.

The thread configuration enables the running driver and supplies its current command, arguments,
and environment. It also carries the saved per-tool settings, including `set_value.approval_mode`.
Saved tool settings are also in the session fingerprint. When an approval changes, the next turn
replaces a loaded provider session that holds the old policy.
An agent with Full access does not ask: OpenBot accepts each Computer Use tool consent once and
saves nothing, as it does for other MCP tools. A Workspace only or Ask first agent shows the card,
and Codex keeps "Always allow" per tool and per provider account.
When Computer Use is off for the agent or the driver is unavailable, the thread keeps the saved
entry disabled. A registration failure stops the thread with steps to repair the configuration or
turn off Computer Use. The application-access questions from the driver still use their existing
approval flow.

### Codex's own Computer Use and browser plugins

Codex loads its bundled Computer Use plugins by default (`computer-use@openai-bundled`, which starts
`node_repl` and `cua_node`, and `unified-computer-use@openai-bundled`, which gives `cua_repl`). It also
loads browser plugins: `browser`, `chrome`, `chrome-dev` and `chrome-internal` (all `@openai-bundled`),
and `browser@openai-curated-remote` (the Browser connector `connector_openai_browser`, Codex 0.172).

Every Codex session sets `plugins.<id>.enabled = false` for all of them in the thread configuration,
also for an agent with Computer Use on. The browser part of these plugins needs a browser access host
that only the ChatGPT desktop app gives to the sessions that it starts. In an OpenBot session, each
browser call fails with "The browser access host is unavailable" (openai/codex#57641), also through
`cua_repl`. Their skills can also tell the model to write a `::browser-complete{title="…"}` line, which
only the Codex apps read. Agents use the OpenBot browser, the user's Chrome through the OpenBot
extension, and OpenBot Computer Use (`computer_use`), which stays for an agent with the setting on.
The thread value wins over the user's own Codex file. Codex (0.160 to 0.170) does not read
`features.computer_use`, so OpenBot does not use it.

A loaded session keeps the plugins of its start, so the session fingerprint has the value
`codex-computer-use-off`. A session that started with Codex's own Computer Use on is replaced once at
the next turn, with the usual handoff. Other sessions keep their fingerprint: a resumed session gets
the new browser value, and is not replaced.
