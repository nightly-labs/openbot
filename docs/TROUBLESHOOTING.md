# Troubleshooting OpenBot

## OpenBot says agent CLI setup is required

Open Terminal and verify the CLI:

```bash
codex --version
```

If the command is missing, install Codex using the official installer:

```bash
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

Then run `codex login`, sign in with ChatGPT, fully quit OpenBot, and open it again. To use OpenAI
API credits instead of a ChatGPT plan, select Add key under API key in Settings > Providers > ChatGPT,
or run `printenv OPENAI_API_KEY | codex login --with-api-key`.

You can use Claude instead. Verify and install Claude CLI:

```bash
claude --version
curl -fsSL https://claude.ai/install.sh | bash
claude auth login
```

If Codex is installed in a non-standard location, launch OpenBot with `OPENBOT_CODEX_PATH` set to the
absolute Codex executable path.

For a non-standard Claude location, set `OPENBOT_CLAUDE_PATH` to the absolute Claude executable path.

## The Linux AppImage exits immediately

On Ubuntu 23.10 or newer and on Debian 13, unprivileged user namespaces are restricted by AppArmor.
The Electron sandbox is built on one, so OpenBot exits during launch and writes a message about the
SUID sandbox or a user namespace to the terminal.

Install the AppArmor profile that ships with OpenBot, then reload AppArmor:

```bash
sudo install -m 0644 build/linux/openbot.apparmor /etc/apparmor.d/openbot
sudo systemctl reload apparmor
```

The same file is inside the AppImage at `resources/linux/openbot.apparmor`. The profile attaches to
the usual places to keep an AppImage; if yours is somewhere else, edit the path in the profile before
you install it.

Do not start OpenBot with `--no-sandbox`. It is not a supported workaround. The sandbox is the
boundary between a web renderer and the rest of your computer, and OpenBot gives its agents full
local access on the other side of it.

## The Linux AppImage says that no fusermount binary was found

The AppImage mounts itself with FUSE. It does not need libfuse2, but it needs the `fusermount3`
program. Install the `fuse3` package (`sudo pacman -S fuse3` on Arch Linux and Omarchy,
`sudo apt install fuse3` on Ubuntu and Debian), then start the AppImage again. With no FUSE, such
as in a container, start it with `--appimage-extract-and-run`.

## Remote desktop is missing on Linux

Remote desktop on Linux needs the x64 AppImage and an X11 session. Sunshine captures the X11 screen
and sends mouse and keyboard input through the XTest extension. Under Wayland, or with no `DISPLAY`,
remote desktop reports that it needs an X11 session. Log in with an Xorg session, or start OpenBot
under `xvfb-run` on a server. The arm64 AppImage does not include the runtime.

## Voice prompts fail on an older Linux

The voice runtime of the x64 AppImage needs glibc 2.32 or later, such as Ubuntu 22.04 or Debian 12.
On Ubuntu 20.04 or Debian 11, the dictation model downloads, but the runtime does not load, and
voice prompts show an error. Use a newer distribution. The arm64 AppImage needs glibc 2.17 or later.

## OpenBot is slow or stops because of the GPU on Linux

On Linux, OpenBot uses the GPU until the GPU fails on your computer. If the GPU process crashes, or a
start stops in its first 30 seconds, OpenBot writes `gpu-crash.json` or `gpu-start.json` in
`~/.config/OpenBot`. While one of these files is there, OpenBot renders on the CPU. A start that
stops with no crash, for example a kill or a power loss, gets one more try with the GPU; a second
stop in a row turns it off. An update with a new Chromium version tries the GPU again. OpenBot
ignores these files when OpenBot 0.75.0 or earlier wrote them: those versions could write them by
mistake after a reboot or a GPU reset. A GPU process restart after a lost GPU context, for example
after suspend, does not count. A GPU process that stops while OpenBot quits or the computer shuts down
or restarts does not count either. A server (`OPENBOT_SERVER=1` or a hosted server) always renders on the
CPU, and its browser runs WebGL on the CPU (SwiftShader) for sites such as the Figma editor. Its GPU
process starts on SwiftShader at once and does not try a GPU first: a virtual display has none. If the
GPU process stops 10 times in a minute, not counting lost GPU contexts, a server quits, and its
service starts it again. A GPU
process crash on a server writes `gpu-crash.json` and turns off WebGL at the next start. Chromium
also renders on the CPU when it blocks the GPU driver, for example in a remote desktop.

When OpenBot renders on the CPU, dialogs and panels do not blur what is behind them, agent
avatars do not move, a theme change does not show its sweep, and the chat does not fade its top and
bottom edges. These effects used the most CPU time.
The agents' browser keeps WebGL on the CPU (SwiftShader), so sites such as CapCut and the Figma editor
still open.

On a Wayland session, a start that renders on the CPU opens OpenBot again on XWayland: on Wayland,
Chromium can leave the window empty, and KDE then shows only a 1x1 taskbar entry. The log then shows
"Software rendering is on, so OpenBot uses XWayland". Without XWayland (no `DISPLAY`), OpenBot stays
on Wayland. To stay on Wayland, start OpenBot with `--ozone-platform=wayland`. The Dynamic Island and the
agent dock above other apps can still move OpenBot to XWayland (see below).

- To try the GPU again, for example after a driver update, remove the file. The log names it.
- To always use the GPU, start OpenBot with `OPENBOT_DISABLE_GPU=0`. A server ignores this value.
- If OpenBot stops at each start, start it with `OPENBOT_DISABLE_GPU=1` to always render on the CPU.
  This value also turns off WebGL.

## OpenBot stops after a GPU driver reset on Windows

On Windows, a GPU driver reset (for example a LiveKernelEvent 141 in Reliability Monitor) stops the
OpenBot GPU process. OpenBot starts it again, and the agents and routines continue. The window can be
empty or flicker for a moment. Earlier versions closed all of OpenBot after a few of these stops
("GPU process isn't usable. Goodbye." in the log).

When the GPU process stops 6 times in 30 minutes, or 10 times in 60 seconds, OpenBot shows "OpenBot
restarts when the agents are idle". When no work runs, it restarts and renders on the CPU until the
next start. OpenBot saves no file for this: the next start uses the GPU again. Click "Restart now" to
restart at once, or "Cancel restart" to stay on the GPU. If the GPU process still stops 10 times in 60
seconds after that, OpenBot restarts on the CPU at once. If it also stops 10 times in 60 seconds on the
CPU, OpenBot quits. A GPU process that stops while OpenBot quits or Windows shuts down
does not count.

## Black spots on the Dynamic Island or the agent dock on Windows

On some Windows computers, the GPU draws the transparent windows of the Dynamic Island and the agent dock
"Above other apps" with black or old pixels while they grow or shrink (electron/electron#40515). To
render on the CPU, turn off "Use the graphics card" in Settings > App behavior and click "Restart
OpenBot". OpenBot restarts when the agents are idle. Animations are less smooth on the CPU, and the
browser of the agents runs WebGL on the CPU. The choice is saved in
`openbot-app-behavior-preference-v1.json` in the user data folder. A server ignores it.

## OpenBot does not start on Linux when the monitor is off

On Wayland, Chromium waits until a monitor is on before it opens a window. When OpenBot starts and
the Wayland session has no monitor, for example after an automatic update, OpenBot starts again on
XWayland. The log then shows "The Wayland session had no monitor". The window shows through XWayland
when a monitor comes on, and the next start uses Wayland again.

- If the session has no XWayland (no `DISPLAY`), OpenBot starts when a monitor is on.
- To always use XWayland, start OpenBot with `--ozone-platform=x11`.

## The Dynamic Island or the agent dock on Wayland

On Wayland, the Dynamic Island and the agent dock "Above other apps" show only through XWayland. Settings then
shows "Restart needed" with a Restart button. After Restart, OpenBot starts on XWayland at each start while the
island is on or the dock is "Above other apps". This is also true when the launcher starts OpenBot with
`--ozone-platform=wayland`, but only after you click Restart. To stay on Wayland, turn off the island and set the
dock to "In the OpenBot window". Without XWayland (no `DISPLAY`), OpenBot stays on Wayland and Settings has no
Restart button.

On Hyprland, OpenBot pins the island and the dock, so they show on each workspace, and turns off blur and shadow
for them. When Hyprland refuses this, the log shows "Hyprland refused", and a window rule can do the same.

## Computer Use is unavailable

Computer Use needs the `cua-driver` binary. An installed release carries it, so the panel reporting
a missing driver means a development build, or a file that was removed. On macOS it also needs the
Screen Recording and Accessibility permissions; Windows and Linux ask for no permission, so there a
driver that answers is ready. OpenBot starts the driver itself; it does not bypass the macOS prompts.

If an installed release reports that the driver is missing, reinstall a complete OpenBot package,
then start OpenBot again. Keep your OpenBot data folder. A separate driver installation cannot
repair an installed release, because the application uses only its bundled driver.

In a development checkout, run `bun run prepare:cua-driver`, then press **Try again** in the panel.
This command writes the same pinned build the release ships.
`bun run cua-driver:doctor` reports which binary OpenBot would use, and `OPENBOT_CUA_DRIVER_PATH`
selects a different one. The installed application ignores that variable: it runs only the driver it
was released with.

On Linux the driver reads the desktop through AT-SPI, so it needs the session bus of the desktop it
is to drive. A daemon started from a container, from `runuser`, or as root against another user's
session finds an empty accessibility tree, and `get_window_state` reports `degraded`. X11 is the
driver's fully supported Linux session. On Wayland OpenBot starts the driver with
`CUA_DRIVER_RS_ENABLE_WAYLAND=1`; set that variable yourself to `0` if your compositor works better
through XWayland. Window rectangles under GNOME also need the driver's own `winrects@cua` shell
extension, which its installer refreshes but does not enable for you.

If the panel reports that permissions are needed, open **System Settings → Privacy & Security** and
grant both **Screen & System Audio Recording** and **Accessibility**, then press **Check again**. A
development build asks for the grants as **Electron**, not as OpenBot, because the development binary
is the responsible process. For the same reason a development grant does not carry over to an
installed release, and each build must be granted once.

## Computer Use reports a locked screen on macOS

If Computer Use reports `screen_locked`, wake and unlock the Mac, then retry the blocked
Computer Use step. The driver needs an unlocked session to read or capture an app window and
send clicks or keystrokes. This can happen with Screen Recording and Accessibility already granted.

A routine can start while the Mac is awake and locked. Steps that use files, commands, or a
service directly can continue. If Computer Use refuses a step, unlock the Mac before retrying it.
For sleep and missed runs, see
[Routines do not run while the computer sleeps](#routines-do-not-run-while-the-computer-sleeps).

## Computer Use is slow

A Computer Use step has two parts: the driver does the action, and then the model reads the result
and chooses the next action. While the driver works, the activity line in the chat shows **Using an
app on this computer…**. While the model works, it shows **Deciding the next step in the app…**.
When the agent writes its own progress note, the line shows that note instead. When the line stays
the same for 5 seconds, the time since it changed shows next to the text.

A driver call usually takes a few seconds or less. To see the time of each call, start OpenBot from
a terminal. Each driver call that takes 5 seconds or more shows in its output as `Computer Use
driver answered`, with the tool name and the milliseconds. A call that gets no answer before the
agent closes the connection shows as `Computer Use driver did not answer`. Set
`OPENBOT_LOG_LEVEL=debug` to show every call. The log does not contain what the agent typed.

Most of the time in a slow step is the model. Its time depends on the model and on the reasoning
effort in the agent settings: a high effort can use tens of seconds before each action. For
mechanical GUI tasks, select a lower effort or a faster model. Name the application and the action
in your request, for example "In Safari, open https://example.com", so the agent does not look for
the target first.

A step also gets slower as the conversation gets longer. The model reads the full conversation
before each action, and each window read stays in it. When the conversation fills the model's
context, the provider compacts it: it writes a summary, which can take minutes, and the chat
shows no action in that time. A new conversation for a new GUI task does not have this cost, and the
agent keeps its workspace. With OpenCode, OpenBot adds a JSON copy of each driver result
to the result text, because OpenCode shows the model only the text. The copy leaves out the element
list, because the tree in the text already names each element by its index.

## A chat is missing after an update

Do not follow the reset steps below. Your messages are stored in one SQLite file, nothing copies it
before an upgrade, and moving that folder puts the only copy out of reach.

Quit OpenBot and start it again first. On launch OpenBot gives a chat back to the agent it belongs to
when an agent and its chat lose track of each other, so a restart recovers most cases on its own.

If the chat is still missing, quit OpenBot and read the file directly. This reports chats that no
agent currently claims, and the number of messages waiting in each:

```sh
sqlite3 "$HOME/Library/Application Support/OpenBot/openbot.db" \
  "SELECT t.thread_id, t.agent_id, (SELECT count(*) FROM projection_thread_messages m
     WHERE m.thread_id = t.thread_id) AS messages
   FROM projection_threads t
   LEFT JOIN projection_agents a ON a.agent_id = t.agent_id
   WHERE a.agent_id IS NULL;"
```

Any row means the messages are still on disk and are recoverable. Report the output with the details
below, and keep the folder where it is until then.

## Facebook shows "App inactive" when you connect Meta Ads

Facebook cannot give your account access through that sign-in app. A new password or a
reinstallation of OpenBot will not change the app status. Check the
[Meta Ads issue](https://github.com/openbot-hub/openbot/issues/13492) for updates.

If your organization has its own approved Meta app, ask its administrator to check the
[sign-in app and callback address](architecture/integrations.md#add-an-application).
Do not post a sign-in link, code or access token in the issue.

## Use a site where you already signed in to Chrome

1. In the OpenBot Chrome extension, open **Settings** and turn on **Share browser tabs**.
   Agents can see open tab titles and addresses without query parameters.
2. Ask the agent to use the open tab. Check the site and the agent before you select **Allow once**.
   Select **Deny** if you do not recognize the request.
3. To stop sharing, turn off **Share browser tabs**. To remove an earlier site approval, open
   **Shared tabs** and remove the site.

## OpenBot shows setup again or your agents are missing

1. Check that you opened the same computer account and the same OpenBot server as before.
   If you used a joined server, select that server in the server list.
2. If the agents are still missing, quit OpenBot. Keep the application data and workspace folders
   intact. Do not reset the app or replace `openbot.db`. The workspace folders alone cannot restore
   the agents, chats and routines.
3. In `logs/main/main.log`, find `Loaded the local profile.` for the affected start. Compare it
   with the previous start if available. `databaseAtStartup` tells you if the database file was
   present, empty or missing before OpenBot opened it. `unknown` means the check failed.
   `setupCompleted` refers only to the setup preferences. A value of `false` does not mean that
   the database is empty.
4. Report the app version, the time of the restart and the values from that log entry. Older versions
   can have no entry. Keep your database, private paths, full logs and chat text out of the report.

## OpenBot will not start and names a stored agent profile

The message reads `Stored agent profile <id> has an unreadable "<field>" value`. Your data is intact:
OpenBot stops before it writes anything, which is what keeps the profile as it is.

Do not follow the reset steps below, and do not move the folder. Install the current version first:
OpenBot now repairs a stored profile field it cannot read and keeps the agent, its chat and its
workspace, while a release from before that repair refuses to start over the same profile.

If the current version still stops, quit OpenBot and read the profile it names. On macOS:

```sh
sqlite3 "$HOME/Library/Application Support/OpenBot/openbot.db" \
  "SELECT agent_json FROM projection_agents WHERE agent_id = '<id>';"
```

On Windows, the same file is at `%APPDATA%\OpenBot\openbot.db`.

Report the field the message names, together with the details below. The output holds your own file
paths, so review it before you publish it.

## OpenBot did not open, several times in a row

When one version stops before it opens several times in a row, the next start shows a recovery
window. Your local data was not reset or overwritten. The window lets you try again, export the
diagnostics, open the data folder, or download a version.

The window offers the previous version only when that version can open your data. Each version
keeps a list of the database changes that it knows, and a version cannot open data that a newer
version changed. OpenBot reads the newest change in your data, without a write, and compares it with
the last version that opened. When that version cannot open the data, or when OpenBot is not sure,
the window offers the latest version instead. An older version would only stop again with the
message below.

When SQLite reports that the database file is damaged, OpenBot says "The OpenBot data on this
computer is damaged" and offers no version: another version cannot open a damaged file. OpenBot does
not move, repair or delete the file. Do not delete the data folder. Quit OpenBot, make a copy of the
whole folder, then export the diagnostics and send the file with your report.

## Security software stops OpenBot on Windows

When security software stops the OpenBot window as it starts, OpenBot says "Security software on
this computer probably stopped the OpenBot window." Older versions show
`ERR_FAILED (-2) loading 'openbot-app://app/index.html'`. A new version can be blocked although an
earlier version worked, because the security software does not know the new `OpenBot.exe` yet. The
same can occur after an update of the security software. Your local data was not reset or
overwritten.

Smart App Control in Windows Security blocks each program file that has no valid signature. OpenBot
0.90.0 had two unsigned files, `ffmpeg.dll` and `dxcompiler.dll`, so Smart App Control stopped it.
OpenBot 0.91.1 and later sign all their files. Smart App Control has no list of trusted
applications, and an exclusion in Microsoft Defender or another antivirus does not change it. In
the Event Viewer, Smart App Control writes events 3077 and 3033 under **Applications and Services
Logs > Microsoft > Windows > CodeIntegrity > Operational**.

1. Install the latest version of OpenBot from https://openbot.run/download, over the installed
   version. When automatic downloads are on, versions after 0.91.1 install the latest version
   themselves when their window is blocked.
2. If the latest version is also blocked, find the OpenBot folder: right-click the OpenBot shortcut
   and click **Open file location**.
3. In your security software, add `OpenBot.exe` from that folder as a trusted application. In
   Kaspersky, open **Exclusions and actions on object detection** in the security settings, then
   **Specify trusted applications**. Add `OpenBot.exe`, and select **Do not monitor application
   activity** and **Do not monitor child application activity** (apply recursively).
4. Start OpenBot again.

Do not start OpenBot with `--no-sandbox`. It is not a supported workaround.

## OpenBot says a newer version saved your data

An older OpenBot started after a newer one opened your data, for example from an old shortcut or a
second installation. An older OpenBot cannot read data that a newer one updated, so it stops before
it writes anything. Your data is intact.

Do not follow the reset steps below, and do not move the folder. When in-app updates and automatic
downloads are on, OpenBot installs the latest version and opens again. Otherwise, or when the
update fails, install the latest version from [openbot.run/download](https://openbot.run/download).

When the latest version is the one that did not open several times in a row, OpenBot does not install
it again. It says that the latest OpenBot did not open, and it keeps your data as it is. Install a
version newer than the one it names when one is available on the
[releases page](https://github.com/openbot-hub/openbot/releases), and report the problem with the
details below.

Then remove the older copy. On Windows, look for a second OpenBot in Settings → Apps, and pin the
new OpenBot again if a taskbar or desktop shortcut opens the old one. Older versions show the
message `OpenBot database version <n> is newer than this application supports (<m>).` The same
steps apply.

## Routines do not run while the computer sleeps

A routine runs only while the computer is awake and OpenBot is open.

- After a sleep, each overdue routine runs one time, when the network is back. OpenBot does not run
  each occurrence that it missed.
- After OpenBot was closed, the routine setting "If OpenBot was closed at the scheduled time"
  decides: skip the run, or run it one time when OpenBot opens.

On macOS and Windows, turn on Settings → App behavior → **Keep this computer awake**. While the computer
is connected to power, it then does not sleep when idle. The display can still turn off. A closed
laptop lid, or a sleep that you select, still sleeps the computer, unless macOS uses an external
display (closed-display mode). On battery power, the computer sleeps as usual, unless you also turn
on **Also on battery**.

If a routine starts but cannot use a Mac app, check whether
[Computer Use reports a locked screen on macOS](#computer-use-reports-a-locked-screen-on-macos).

`pmset -g assertions` can show an OpenBot entry named `WebRTC has active PeerConnections`. It
exists only while another device is connected to this computer, so the computer can sleep after that
device disconnects. With the setting on, the entry is named `Electron`.

To see when a Mac slept, run `pmset -g log | grep -E " Sleep | Wake "`. `logs/main/main.log` (see
[Report a problem](#report-a-problem)) has a `Keeping this computer awake.` line when OpenBot
starts to keep it awake. For routines that run when no computer of yours is on, use a
[hosted server](hosted-servers.md) or a [self-hosted server](self-hosted-server.md).

## A company firewall or proxy blocks OpenBot

Sign-in shows "A firewall or proxy on this network blocked OpenBot from reaching `<host>`" when a
network filter, such as Fortinet, answers in place of the OpenBot service. This occurs when the
filter shows a block page, or when it inspects TLS with a root certificate that the computer does
not trust.

OpenBot trusts the root certificates in the operating system store, as a browser does. If the
company installs its inspection certificate on the computer, OpenBot accepts it. Agent CLIs that
OpenBot starts, such as Codex and Claude, check certificates by their own rules. Do not turn off
certificate checks to work around a block.

Ask the network administrator to allow these hosts over HTTPS (TCP 443) and WebSocket:

| Host | Use |
| --- | --- |
| `api.openbot.run` | Accounts, sign-in, teams, and hosted servers |
| `signal.openbot.run` | Connection setup for teams and remote servers |
| `openbot.run` | Public site and images in invitation emails |
| `*.openbot.run` | Hosted servers and sites, and `analytics.openbot.run` |
| `github.com`, `*.githubusercontent.com` | App updates |

Teams and remote servers also send WebRTC traffic to the other device or to the TURN relay that
Signal names, on the UDP and TCP ports that it names. A filter that blocks WebRTC makes these
connections slow or stops them. Conversations stay on the computer; the [privacy policy](../PRIVACY.md) lists what each
host receives.

If the filter puts `openbot.run` in a blocked category, the administrator can ask the vendor to
review it. For Fortinet, use the FortiGuard web filter lookup.

## A server connects slowly through a VPN or proxy app

A proxy app, such as Clash, Mihomo, Shadowrocket, or Surge, can send OpenBot traffic through a
remote proxy. Many proxies do not carry UDP. Then the connection to a joined server uses a slower
path, it fails more frequently, and it must reconnect more often when you open the app again.

Send OpenBot traffic directly, not through the proxy. Add this rule above the other rules of the
proxy app:

```text
DOMAIN-SUFFIX,openbot.run,DIRECT
```

If the app uses fake-IP DNS, also add `+.openbot.run` to the fake-IP filter (`fake-ip-filter` in a
Clash or Mihomo configuration). Then the connection uses the real addresses of the OpenBot hosts.

This rule covers sign-in, Signal, and the TURN relays. It does not cover a direct path to the
server, because that path uses an address, not a name. When the direct path fails, OpenBot uses a
TURN relay.

## Reset OpenBot

Quit OpenBot before moving data. To reset application state and the shared browser profile while
keeping agent workspaces, move this folder somewhere safe:

```text
~/Library/Application Support/OpenBot
```

To also reset agent workspaces, managed transfers, and downloads, move this folder as well:

```text
~/OpenBot
```

OpenBot creates fresh folders on the next launch. Review and back up their contents first. Do not
remove `~/.codex` or `~/.claude` unless you intentionally want to manage CLI login and history.

## Uninstall

Quit OpenBot. On macOS remove `OpenBot.app` from Applications; on Windows use the installer's
uninstaller; on Linux delete the AppImage, `~/.local/share/applications/openbot.desktop`,
`~/.local/share/icons/hicolor/256x256/apps/openbot.png`, `~/.local/share/icons/openbot.png`, and
`/etc/apparmor.d/openbot` if you installed the profile. If
you also want to remove local OpenBot data, follow the reset steps above. Agent CLIs and their data
are independent and are not removed with OpenBot.

## Report a problem

Use the [bug report form](https://github.com/openbot-hub/openbot/issues/new?template=bug_report.yml)
for reproducible bugs. It asks for the platform, the OpenBot version (Settings → Updates on the
desktop), the operating system and hardware, the provider and its CLI version, the steps, and the
expected and actual results. When a provider row shows an error, select **Copy diagnostics** in its
menu and paste the result into the form.

For a problem in the iPhone or Android app, use the
[mobile app bug report form](https://github.com/openbot-hub/openbot/issues/new?template=mobile_bug_report.yml).
It asks for the full app version line from Settings → About. Settings → Support → **Save log file**
makes a log that you can attach. Attach it for a connection or network problem: we will most
probably close such a report without it.

Never publish tokens, `~/.codex`,
`~/.claude`, conversations, private files, Electron user data, or full unreviewed diagnostics.

When the desktop app closes by itself, look in the `logs` folder of its user data
(`%APPDATA%\OpenBot\logs` on Windows, `~/Library/Application Support/OpenBot/logs` on macOS,
`~/.config/OpenBot/logs` on Linux):

- `main/main.log` has a `Quitting: <reason>.` line when OpenBot quit by itself or was closed.
- `trace.ndjson` has an `exit` line with the same reason, and a `crash` line for each renderer or
  helper process that stopped.

When OpenBot or a server freezes again and again, `stall-profiles.ndjson` in the same folder has a line
for a minute in which the main process stopped for 2 seconds or more, twice in a row. The line names
the OpenBot functions that used the time (`top`) and their callers (`stack`). It holds no paths and
none of your data, so you can attach it to a report.

When a server uses all its memory, `main-stall-stacks.ndjson` in the same folder has a line with the
stacks of the main process while it stopped or while its memory was high. The first frame of each
stack names the OpenBot function that ran. It also holds no paths and none of your data.

A dump in the `Crashpad` folder next to `logs` means a process crashed. Tell us that a dump exists,
but do not attach it publicly: it can hold secrets. When neither file has a reason and there is no
dump, something outside OpenBot stopped it.
