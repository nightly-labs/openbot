# Channels, messaging, and mobile

## iPhone Live Activity updates

The phone and a host build the same Live Activity view with `@openbot/team-client`:
`dynamic-island-coordinator.ts` gives the state, and `live-activity-props.ts` turns it into the props
that the widget shows. While the app runs, `use-live-activity.ts` publishes them itself.

iOS stops the app and its connections in the background. So the phone registers the push token of
its activity with the active host (`live-activity-push-v1`, `POST /v1/live-activity/registration`),
with `away: true` when it leaves the foreground. `LiveActivityPushService` in `src/main` keeps the
registration in memory for that session. While the phone is away, each agent event (at most once a
second) reads the runtime snapshot of the agents the member can see and the member's read state,
builds the props, and sends a change. iOS has a budget of priority 10 updates for each
hour and can delay or drop the updates above it, and several agents change the state often. So priority
10 is only for an alert, a new request, failure or reply, and an agent that finishes its work. Each
other change has priority 5, which does not use the budget: work that starts, a request that someone
answered on another device, and a count or a text that changes. The first update after the phone
says that it goes away also has priority 5, because it repeats the view that the phone showed a moment
before; after a closed connection the phone can show an old view, so a request, a failure or a reply
has priority 10 then. A priority 5 change inside a state
waits 5 seconds. An unchanged state is sent again every 10 minutes, so its stale
date moves on; a host that sleeps stops this, and the view then shows that it is out of date. An idle
state ends the activity.

`live-activity-seal.ts` seals the props with keys derived from a secret that the phone makes for
that host (an HMAC of the phone secret and the server ID). The
host sends the sealed text to `POST /v2/remote/hosts/:hostId/live-activity` with its machine
credential. The Worker checks the credential and a per-host rate limit, makes the APNs payload, and
forwards the request. It stores and logs nothing. The widget cannot load a
library, so the phone composes its layout with the two widget keys and the App Group folder, and
`live-activity-open.ts` opens the sealed props with its own SHA-256. Button links that change host
state carry an HMAC signature, which the app checks with the key of the host that the action goes
to, so one host cannot sign an action for another.

Apple refuses a new APNs provider token (`429 TooManyProviderTokenUpdates`) when the token changes
more than once in 20 minutes, and a token is valid for 60 minutes. One Durable Object,
`ApnsProviderToken` (`idFromName("apns-provider-token")`), is the only code that signs the token. It
keeps the token in its storage and signs a new one when the token is 40 minutes old, or after Apple
answers `ExpiredProviderToken` or `InvalidProviderToken` for a token that is 20 minutes old or more.
Each Worker isolate keeps a copy and reads the object again when the token is 40 minutes old, the same
age at which the object renews it, or once after one of these two answers. Thus no isolate sends the
old token after another isolate has received the new one. When the object does not answer, the push is `unavailable`; the
isolate never signs a token itself. The object keeps one row: the token, its time, the key ID and the
team ID.

A question, an approval or a browser step can be of a side thread of an agent or of a channel thread.
The tap link and the button links of such a view name the thread of the request in a `thread`
parameter (`DynamicIslandCoordinator.requestThreadId`). The runtime work of an agent has the work of
its side threads too, so a view that shows work names the side thread that runs the turn
(`DynamicIslandCoordinator.workingTurn`; the host reads the thread from `AgentService.listTasks`, the
phone from the thread lists that it has read). The parameter only says which conversation
the app opens, so it is outside the signed action, and an app from before it reads the same links
and opens the agent's chat. The app opens the thread as it opens the thread of a notification (see
[Side thread notifications](#side-thread-notifications)). A link that starts the app gives the
route of the agent's chat, and the thread opens when the app can navigate
(`live-activity-link.ts`).

The host never starts an activity, so a card that the user swipes away stays away while the app is
closed. The phone remembers the swipe in `live-activity-dismissals.json`. A failed turn stays hidden
until the host clears it. An unread view does not start again while each agent in it has the same first
unread reply and no more unread replies than at the swipe; a new reply, a request, a failure or new work
shows the card again. The phone keeps this through a cold start, while the read state of a server is
still loading, so an agent that is not in the list yet does not clear the swipe. iOS does not tell a
swipe from a card that the host ended, and the host can change the card while the app is closed. So
the phone keeps only the unread view that it showed itself: a card that the host changed to a view the
phone did not show can come back once after a swipe, but a card that the host ended never hides a new
reply.

## iPhone notifications

A host sends an iOS notification when an agent finishes a turn, stops with an error, cannot start a
message or a routine run (`error` with the code `delivery_start_failed`), or waits for input, an
approval, or a step in the browser (`browser-takeover-requested`, also for a password or a code).
The desktop and the web client notify about the same events (`agentEventCanNotify`), and all three
decide as one: `notificationForAgentEvent` in `@openbot/team-client` applies the level of the server
(`all`, or `needs-me` for the events that wait for the user), or the member's own level of the agent
(`agent-notification-levels-v1`, see [servers](servers.md)), the switch of the agent, and the quiet
routine runs. The desktop and the web client close the notification of a request when an
`agent-input-resolved` or `browser-takeover-resolved` event comes, also for an answer from another
device. The title is the agent name. When the phone shows previews, the text is the
preview of a desktop notification: the lead of the answer of that turn, the question, or the action
to approve, with secrets redacted. The lead (`messageSummary` in `packages/team-client`) is the first
sentences of the message, without code blocks, tables, headings or mail headers, with tool names as
words and redaction marks as `•••`. A reply that is only an HTML page or only an `html` code block
shows the page title, else its headings, else its visible text, without styles and scripts
(`replyPreview`); secrets are redacted after this step. The Live Activity shows the same lead, without this HTML step. Otherwise it is the fixed desktop text, such as "Finished working.".

Channels are an exception. The desktop and the web client notify an agent reply in a channel from
the channel list (`channelReplyNotifications`), because the channel service consumes the
`turn-completed` event of a channel thread. On a host with `channel-attention-v1`, each summary names
the author and status of its newest message, the thread of each member, and `openTasks`: its
queued, waiting and running tasks. The released `activeTasks` counts only running tasks, so it is 0
while a task waits for the tasks it passed on. A reply notifies once, when the work of the channel
ends (its newest message is an agent's and stopped streaming, and `openTasks` is 0), while the
channel has unread messages. Work that writes many messages, asks a question on the way, or passes
parts to other agents thus notifies once, at its end. The desktop reads the agent list for a
notification only when a reply is new, and it reads no channel list for a server whose replies
cannot notify. The title of a prompt, an approval or
a takeover on a channel thread names the agent and the channel (`notification.channelTitle`), and a
click opens the channel. The phone gets no channel reply notification. For a phone that sends
`channel-attention-v1`, the host names the channel in the title of a prompt, an approval or a
takeover on a channel thread (`PushNotificationService` reads `HostService.channelForThread`), and a
tap opens the channel. An older phone gets the agent name as the title, as before.

The phone registers with every connected server that supports `push-notifications-v1`
(`POST /v1/push-notifications/registration`): the APNs token of the app, the secret of that host (the
same one as for the Live Activity), the language, the level, a mute end, the preview switch, the sound
(`none` when Play sound is off), the start of its Live Activity of that host, and `away`. One sound is for notifications and the Live Activity. With
notifications off, Live Activities on and Play sound on, it registers with no token: the host then
sends no notification, and uses the registration only to make the Live Activity play the sound. It
tells each host again after each connection and when a choice changes, and removes the registration
when nothing is left for that host or the user signs out. A level of
"Nothing" and a mute with no end remove it too. `PushNotificationService` in `src/main` keeps the
registrations in `openbot-push-notifications-v1.json` in the user data folder, readable only by the
user, so a phone that does not connect after the host restarts still gets notifications. It sends
only while the phone is away or its connection is closed. iOS can suspend the app before it says
that it goes away, and the host sees the lost path about 30 seconds later. So an event that comes
while the phone looks on screen is kept in memory for 5 minutes (`HELD_EVENT_MS`). When the phone
says that it is away, or its path fails, and does not come back within 3 seconds, the host sends
each kept event that the member has not seen: a reply that is still unread in the agent's own chat,
a failed turn that still shows as failed, or a request that nobody answered. During a voice
conversation, a phone on a host with `push-notification-voice-call-v1` sends the agents and the
threads of the call (`/v1/push-notifications/voice-call`) each minute: the agent's main thread, or
the channel's agent threads. It sends empty lists when the call starts to end. The host keeps them in
memory for that session for 3 minutes after each send. In that time it sends and keeps no finished
turn (a reply or a failed turn) of those agents in those threads to that phone: the call reads the
reply aloud. Their turns in other threads, such as side threads or direct chats, still go out. Questions, approvals and sign-in waits of those agents still go out. A send that the
account service, Apple or Google does not take goes again after 10 and 60 seconds. No event goes while the member uses a
desktop app, which shows the event and asks for input, an approval, or a browser step itself: that
computer had input in the last 30 seconds (`powerMonitor.getSystemIdleState`), and
the window of the host's own desktop app has focus or shows the event as a desktop notification, for
the owner (`desktopShowsAgentEvent`: desktop notifications on, and the mute and the level of this
computer's server let the event through); or the member sent, answered, or typed from another session in the last 30
seconds (`TeamApiServer.lastMemberUseElsewhere`, kept in memory); or the computer of the member's
desktop app had input, in any app, in the last 30 seconds (`computer-activity-v1`, see
[servers](servers.md#computer-activity)). The time is short because a task can end at any time after
the member leaves the computer. An unpackaged app reads another time in whole seconds from
`OPENBOT_DEV_AWAY_SECONDS`, for the host and for the desktop that reports its input, so a check
need not wait 30 seconds. While the phone shows a Live Activity of
this host that iOS still updates (8 hours from its start, which the phone gives because a host that
restarted does not know it), and the next view of the activity shows the event, the host sends no
notification (`LiveActivityPushService.showsEvent`). The view shows one item, so a reply while
another agent works, or a failure while another agent waits, still notifies. An activity whose last
update did not go out does not replace notifications. With a sound (Settings > Notifications > Sound), the next
update of the activity alerts at once, so iOS lights up the screen, shows the activity, and plays
that sound; with Play sound off, the activity updates silently. iOS does not tell the host when
the user removes the activity, so until the app runs again such an event shows nowhere.

`push-notification-seal.ts` seals the notification with keys of their own, made from the host secret.
The host sends it to `POST /v2/remote/hosts/:hostId/notification` with its machine credential and the
account session of the phone. The Worker checks the credential and a per-host rate limit, and sends
nothing for a session that has ended, a revoked membership, or a signed-out device, because the host
does not learn about these. It makes the APNs alert itself, with "OpenBot" as the only text,
`mutable-content`, the sound, and the sealed bytes. It stores and logs nothing. A `410` answer, from
the Worker or Apple, removes the registration.

The same APNs relay sends the empty watch widget pushes (`POST /v2/remote/hosts/:hostId/widget-push`);
see [Widget push](watch-relay.md#widget-push). The Firebase sender of the Android notifications sends
the Wear OS watch pushes (`POST /v2/remote/hosts/:hostId/wear-push`); see
[Wear OS push](watch-relay.md#wear-os-push).

The Notification Service Extension of the app (`apps/mobile/plugins/with-notification-service.js`,
`NotificationService.swift`) opens the seal with the keys that the app writes into the App Group
file `push-notifications.json`, and shows the agent name and the text. For main-chat replies with
previews on, the host also seals up to 1,500 characters of the redacted reply (shortened to fit
`NOTIFICATION_SEALED_LIMIT`), its message ID, and its timestamp; the extension writes the sealed
payload into `push-notification-inbox/` in the App Group (at most 20 files, protected until first
unlock). It deletes the files older than 24 hours only when it stores a new one, so a file stays
longer while no reply arrives and the app stays closed; the app skips such a file. When the app
enters the foreground after unlock, it drains those files into an
in-memory view in `MobileConversationStore` so the reply shows before WebRTC reconnects, and clears
each preview once live messages arrive; sign-out, session expiry, and server removal delete the
folder or the removed server's files. It refuses content that names another server than the one
whose keys open it. A notification that it cannot open shows the app name and the fixed sentence
`mobile.app.notification.unreadable` in the language of the app, not an empty body. The app writes
this sentence into `push-notifications.json` with the keys. The extension keeps a copy without file
protection in `push-notification-unreadable.txt`, because iOS does not let it read the keys file
before the first unlock after a restart. Sign-out deletes both files. iOS groups the notifications
that the extension cannot open into one stack (thread `openbot.unopened`).

The app writes the keys file in one step (native module `OpenBotPushKeys`: `Data.write` with
`.atomic` in `modules/push-keys` on iOS, a temporary file and a rename in `AtomicFiles` of
`modules/android-notifications` on Android), so the extension never reads a part of it. A sign-in waits
until the sign-out has deleted the old phone secret (`live-activity-keys.ts`), so a new session cannot
register the old secret with a host.

When the extension or the Android service cannot open a notification, it adds the time, a reason code
and the number of server keys to `push-notification-failures.json` (the App Group on iOS, without file
protection; the files folder on Android) and writes it to the system log. Each time the app comes to
the foreground, it moves these entries into the support log and deletes the file, so a user can send
them with the mobile log. The reason codes are `no-payload`, `keys-missing`, `keys-locked` (before the
first unlock), `keys-broken`, `payload-broken`, `no-key` (the host has an old key), `content-broken`
and `timeout` (iOS only). The file holds no keys, names or text.

A tap opens the conversation of the thread that the notification names: the channel of a
channel thread, a side thread of the agent, or else the chat of the agent.

### Side thread notifications

A turn in a side thread sends no `turn-completed` outside `AgentTasks`. When the turn is not quiet,
`AgentTasks` sends the local `thread-turn-completed` event, with `routine: true` for the thread of a
routine. `PushNotificationService` sends a routine thread turn to each phone, as it did when a
routine ran in the agent's chat. It sends the turn of another side thread only to a phone that
advertises `push-notification-threads-v1`, because an app from before it opens the agent's chat, and
only while that phone did not turn these notifications off (`POST /v1/push-notifications/threads`
with `replies`; Settings > Notifications > Thread replies). The host keeps the choice with the
registration of the session in `openbot-push-notifications-v1.json` (`threadReplies`), also when the
phone registers again. A request for input, an approval or a browser step of a side thread does not
read the choice. The level, the mute, the preview and the Live Activity check apply as for the
agent's chat, but the Live Activity shows the replies and the failed turn of the agent's own chat
only, so it never replaces the notification of a side thread turn. The desktop notification and the
completion sound still use routine thread turns only. So for the turn of another side thread, the
phone stays quiet only while the member uses OpenBot: the window of the host's desktop app has focus,
or the member sent, answered, or typed from another session in the last 30 seconds. Input in another
app on a computer does not count for it, because no desktop then tells about that turn. A host does
not keep such a turn for a phone that does not take it.

A joined desktop and the web client get the routine thread turn through the optional
`routine-thread-turn-v1` capability (`packages/contracts/src/team-protocol/routine-thread-turn-v1.ts`).
The host sends a client with the capability a `routine-thread-turn-completed` event with the agent,
the thread, the task, the turn and its status, and the client changes it back to
`thread-turn-completed`. The desktop then notifies as for the host's own routine thread, and reads
the preview from the task through `/v1/agent-tasks/read`. The web client notifies the turn as a
`turn-completed`. The phone app also gets the event and ignores it, because the host's push already
tells the phone. A host does not send the event of another side thread, and a client without the
capability gets nothing, as before.

The notification data has the thread of the event, not a task id, and the phone does not know the
thread of an agent's own chat. So the app (`outside-target.ts`, used by `(app)/_layout.tsx`) opens
the channel whose thread it is, or the side thread when the phone has read the agent's thread list.
Else it opens the agent's chat at once and reads the thread list from the host
(`agent-tasks-v1`); when the thread is a side thread, it opens on top of that chat. While the app is
on screen, a notification of the chat or the side thread that shows is not shown again.

## Android Live Updates

The Android app shows the same views as the iPhone Live Activities. The agent view and the voice
conversation are ongoing notifications that ask Android to promote them
(`setRequestPromotedOngoing`), so Android 16 and later show them as Live Updates in the status bar
and on the lock screen. Older versions show them as ongoing notifications. `LiveUpdates.kt` in
`apps/mobile/modules/android-notifications` builds them from the same props as the iOS widget:
the title and the detail as big text, the rows or the unread agents as lines, the compact text as the
status bar chip (`setShortCriticalText`), and up to three buttons, each an `openbot://` link that
`+native-intent.tsx` reads as on iOS. Text that the widget shows as Markdown shows as plain text.
`agent-live-activity.android.ts` and `voice-call-activity.android.ts` give `use-live-activity.ts` and
`VoiceCallActivitySync` the same interface as the iOS loaders, so the publish, dismissal and restart
rules are the same. The user can swipe the agent view away; then `isActive` is false, as for a
dismissed Live Activity. An `AlarmManager` alarm at the stale time shows the stale text, as the
widget does at its stale date.

While the phone is away, the active host sends the updates through Firebase Cloud Messaging
(`live-activity-push-android-v1`, `POST /v1/live-activity/android-registration`). The registration
has the Firebase token instead of the APNs token and environment. `LiveActivityPushService` keeps it
with the iOS registrations and builds and seals the props in the same way, with the same priority
rules (`urgent` instead of priority 10). The host sends `{ token, sessionId, event, sealed, timestamp,
staleAt, urgent }` to `POST /v2/remote/hosts/:hostId/android-live-update`. The Worker checks the
credential, its own key in `LIVE_ACTIVITY_RATE_LIMITER` (`live-update:host:<hostId>`) and the session,
and sends a data message with `liveUpdate` (`update` or `end`), `timestamp`, `staleAt` and `sealed`,
with priority `HIGH` when `urgent`, a 15-minute TTL and the collapse key `openbot-live-update`.
`OpenBotMessagingService.kt` gives the message to `LiveUpdates.applyPush`, which changes only a view
that shows, ignores an update older than the last one, and opens the seal with the keys of the
active host that the app writes into `live-update-keys.json`. A seal that it cannot open shows the
fallback view as stale. A host advertises the capability only when it has an Android sender.

## Android notifications

An Android phone gets the same notifications in the same conditions, through Firebase Cloud
Messaging. The host does not check the Android Live Update before it sends a notification. The phone registers with
every connected server that supports `push-notifications-android-v1`
(`POST /v1/push-notifications/android-registration`): the Firebase token of the app, the secret of
that host, the language, the level, a mute end, the preview switch, and the sound. A registration
always has a token. `PushNotificationService` keeps it in the same file, as an entry with
`platform: "android"`; a host from before this capability drops such an entry when it reads the file.

The host sends the sealed notification to `POST /v2/remote/hosts/:hostId/android-notification`. The
Worker checks the credential, the notification limit of the host and the session, as for an iPhone.
It signs an OAuth token with the Firebase service account key (`FCM_SERVICE_ACCOUNT`) and sends a
high-priority data message with `sealed` and, unless the notification is silent, `sound`. It stores
and logs nothing. Firebase answers `UNREGISTERED` or `SENDER_ID_MISMATCH` for a token that no longer
reaches the app, and the Worker answers `410`, which removes the registration.

`OpenBotMessagingService.kt` (`apps/mobile/modules/android-notifications`) gets the message, also
while the app does not run. It opens the seal with the keys that the app writes into
`push-notifications.json` in its files folder, and gives the notification to `expo-notifications`,
so a tap reaches the app as on iOS. When no key opens the seal, it shows the app name and the
sentence `mobile.app.notification.unreadable` from the same file. When the file is missing, the
phone is signed out, and the service shows nothing. An unopened notification has the fixed
identifier `openbot.unopened`, so a new one replaces the last one. Android plays the sound of the notification channel, so the app
makes one channel for each sound (`android-notification-channels.ts`), and the service picks the
channel of the sound in the message.

Notifications only inform; they have no buttons on either platform. An answer from a button would
have to reach the computer over the WebRTC connection of the app, which Android does not let a
closed or frozen app build: React Native stops its timers and its view updates in the background,
and the web view that holds the connection does not connect again after Android froze the app.

## Shared channel chats

Channels are separate from sidebar sections. A channel has one host, a purpose, participating agents,
a selected lead, and linked agent conversations. Agent membership selects who can receive work.
It does not restrict human access: each authenticated server member can read and use its channels.
The Electron app provides the channel interface. A creation dialog provides member search and optional
coordination settings. The chat shows each author and keeps settings in a side panel. Channels use the sidebar
context menu for management and have no Pause or Resume controls. The mobile app has its own channel
interface (see below).

`ChannelStore` stores the canonical transcript, channel configuration, tasks, assignments, summaries,
execution threads, and human read positions in SQLite. Migration 18 adds these projections without
changing existing agent data. Channel commands use the orchestration log and command receipts.
Messages have stable IDs and per-channel sequences. A channel projection can be rebuilt from its events.
Archiving stops channel work and retains its records. Restore makes the chat available for new messages again. Neither action removes agents or linked conversations. The sidebar calls archiving "Delete". On desktop and web, the row menu in Deleted channels restores a channel; it shows to the people who can delete one.

A channel can have a picture. `channel_json` keeps an optional icon (`{ name, hue }`) and an
optional `imageUrl`. A channel save keeps both when its draft has no `icon` key. The image is a file
for each version under `userData/avatars/channels/<sha256(channel id)>/`, served as
`openbot-avatar://channel/<id>?v=<version>&type=<mime>`. `ChannelService.setImage` writes the new file,
commits the URL, and then removes the old file. Archiving keeps the file; only the permanent
delete of the channel records removes the folder. An icon or
color choice removes the image. A name or hue that this version does not know shows the member
faces or the default color. The channels-v1 Team API codec keeps only its released fields, so a
client without `channel-picture-v1` shows member faces. A client with it reads and edits the picture
through the host (see below).

Each channel-agent pair has a separate execution thread in `projection_threads`. The normal agent
thread is never replaced. Provider sessions, turns, questions, approvals, attachments, compaction,
and restart recovery use the explicit execution thread. These internal execution records do not
create extra navigation entries. The per-agent drain scheduler remains the authority for work.

`ChannelService` selects the owners of a request. A selected recipient has priority, followed by the
task attached to a reply, a reply to a member message that has no task, a clear follow-up to the sole
open task or to the open root tasks that several members own for one request, and a channel with one
available member. These selections use no model. Other requests use
the lead's provider, model, and reasoning setting in a separate session with no work tools. The
request supplies the accepted result schema and the channel summary in place of the transcript.
Routing selects each member whose role or area the request touches, and only those (`agentIds`). A
request in the area of one member goes to that member. A request that tells one member to get parts from
other members or to combine their answers goes to that member only, and it gives out the parts. A greeting, a question about the channel, an
unclear request, or a request in the area of no member goes to the lead only (the prompt names the
lead), and the lead can ask the person in its own reply. A request for opinions or feedback on shared work goes to each member whose area gives a
different view, and a request to the whole group goes to all of them. Each selected member gets its own root task for the same request message, answers in its own reply, and
gets the request's attachments; its packet names the other members that answer, but does not carry
their replies to that request, so each member gives its own view. This stays true after a typed
"continue" makes the follow-up the request of a task: the replies count from the first request. After
the member wrote its own complete reply or result (not commentary), a follow-up gets the other replies, so it can ask about them. The packet cursor stops before the
first reply it leaves out, so a later turn of that session gets it. A member that the
model names but that cannot take work is left out. Invalid or stale routing cannot broadcast a
request. Routing can select an existing task or indicate that a message needs no answer. It cannot
ask a question: the routing model used that outcome to answer the person as Coordinator (#4401). A
model that still returns the old `question` outcome routes to the lead, so the coordinator posts only
routing failures. A message that mentions a member that can take work is never idle: routing that
returns idle gives it to the mentioned members, as a person who is named in a group chat answers.
An existing task that routing selects keeps its instruction, and the new message is its follow-up.
Each selected owner or existing task adds one channel message from the lead, so the selection is
visible and the user can correct it. Deterministic selection adds no message, and a lead that selects
only itself adds none: its reply shows who answers. A routing answer that does not decode goes to the
lead, as an unclear request does. The log gets the answer length and its field names only, not its
text.

A message that opens with agent mentions ("@A @B what do you think?") goes to each mentioned member
that can take work, with no routing turn. A quote tag before or between the mentions does not end
the address, because the composer puts a quote where the caret is. A message that opens with `@everyone` goes to each member
that can take work. `@everyone` is plain text, not a tag; the channel composer's mention picker
offers it. The host reads the address from the text (`leadingAddress`), so a client that sends only
the first mention in `recipientAgentId` reaches all of them, and the Team API wire does not change.
A message that opens with typed "@Name"s and no tag ("@Ana @Ben, ideas?") goes to each member with
that exact name (case-insensitive, the longest name wins), also with no routing turn. The host reads it; the contract
parser does not change. A routine run reads its text in the same way. A request to more than one
member does not continue the task of the message it replies to. "continue" (or "resume", "go on",
"keep going") continues each stopped root task of the newest request that has one. A failed root
task continues only when no root task is stopped. When the message has a recipient, that member's
own stopped (or else failed) task continues first. Older open work does not block it, and a member
that still works stays as it is. A resumed task keeps its instruction; the dispatch and the packet
add the new message as a follow-up line. A child task gets the follow-up only when the message
replies to that task, because a new child task has the request of its parent. A request that needs routing in a channel with no lead stops with the reason
`channelLeadRequired`. A save that sets a new lead queues these requests again, and the lead routes
them. A lead change does not move a task that already has an owner. The member packet names the lead
(`leadAgentId`).

Channel tools retrieve history, assign a child task, transfer ownership, and report results. The
runtime supplies channel and caller identity. A child keeps its parent owner; a transfer changes it.
Only assignments and awaited results start turns. Completed child results are combined before the
owner returns. `channel_assign` and `channel_transfer` refuse a member that answers the same request in a root
task of its own: another task made it post the same answer again (#11082). The limit is eight automatic assignments per root request and, by default, two active assignments
per channel (`CHANNEL_PARALLEL_LIMIT`). A person who can chat with every member sets 1 to 8 for one
channel in Channel settings > Agents at once (command `set-parallel-limit`, stored as
`parallelLimit`). A higher limit starts queued work at once; a lower limit lets running work finish.
A joined server has the setting with the optional `channel-parallel-limit-v1` capability.

An agent can also give work to a channel from another conversation, such as its direct chat with
the user. `list_channels` lists the open channels with their lead and members.
`send_to_channel` posts one request (`ChannelService.handoff`): a complete brief, optional
recipient agents, and optional file paths that the channel copies as attachments. The message has
the sending agent as a member author with the id `agent:<agentId>`. The assignment of a root task
from it starts with "Request from OpenBot teammate <name> (<agentId>)" (`assignmentText`), so the
member does not read the agent's words as the user's. A follow-up under that line names its
sender, such as "Follow-up from the user". Routing is the same as for a person's request: each named recipient and each opening @mention gets a root task, and with none the
lead routes it. A channel without a lead refuses a request that names nobody
(`channelLeadRequired`). The command does not go through `parseChannelCommand`, so no client can
post as an agent. The tool call id gives the operation id, so a retried call posts no second
message. Inside a channel task, `send_to_channel` is refused; use `channel_assign` or
`channel_transfer`. It is also refused in an external chat thread and in a turn that answers a
teammate request from one (`answersMessagingRequest`): the channel result comes back to the agent,
not to the external chat, so the person would get no answer (#6160).

`send_to_channel` takes an optional `historyScope` (#26050): `after` and `before` (UTC times, `after`
included, `before` not), `taskIds` and `excludeTaskIds` (task ids or request message ids, at most
`CHANNEL_HISTORY_SCOPE_RUN_LIMIT`). A run is a root request with its subtasks, results and replies.
`#handoffHistoryScope` resolves each id to the root task ids of its run (the root tasks of one request
are one run), refuses an unknown id and an empty window, and stores the scope as `historyScope` on each
root task of the request. A root task id stays the same when a person continues the run, but its
`requestMessageId` changes. Routed sibling tasks copy the scope. The lead routing call of a scoped
request gets only the messages in the scope, and no summary or other open tasks. A routing answer
that names an open task is ignored for a scoped request, so the lead takes it and the scope stays. The field is host data: the Team API task decoder does not send it.
In each task of that request, `ChannelHistory.prepare` keeps only the messages of the request's own
run and the messages in the scope (`runHistoryFilter`), leaves out the summary and the saved channel
memories (they have no run), and says the scope in the packet. `channel_history` in that task gives only the same messages, also for `messageId` and
`attachmentId`. A scoped packet does not move the delivered context cursor, so the next unscoped
packet still gives the messages that the scope left out. Each later turn of the same scoped task gets
the scoped messages again for the same reason. Limit: a continued provider session still
holds the text of earlier requests that it got. For an audit that must not see a thread at all, use a
member that has not worked in the channel, or start a new channel conversation first.

The result of each root task comes back to the sending agent as a teammate reply
(`ChannelRequestReturns`). When a root task of an `agent:<agentId>` request becomes completed,
failed, cancelled or paused, the channel `changed` hook queues one mailbox message from the task owner (or
the lead) to that agent, with `replyToMessageId` set to the channel request id and
`expectsReply: false`. The text names the channel and gives the `channel_result` of the newest
assignment of the task, or else the newest completed answer after the request, with its attachments.
A failed or cancelled task gives a blocked note with the task error. A paused task (a person
stopped it, or OpenBot paused it) gives a paused note that tells the agent not to send the request
again: when the task continues and finishes, a new result comes back. A paused note is not sent
when the task already sent a note and did not run again, so archive or Stop on a failed or paused
task sends nothing. When a person continues the task, its request message changes, so the return
finds the request in the newest `agent:<agentId>` message of the task sources and replies to it. The idempotency key holds the task id, revision and state, so a task that is resumed and
finishes again sends a new result. At start, the tasks that are already finished are marked as
handled, so an upgrade or a restart sends no old results. A send that fails is reported
(`channel_request_return_failed`) and is not tried again. A request sent from a side thread keeps that
thread's id (`senderTaskId` on the request message), and the reply goes to that side thread while it
is open. The reply goes to the main chat of the agent when the request came from the main chat, when
the side thread is archived or deleted, and for a request sent before this id was kept (#15476). When
the owner (or the lead) is the sending agent, the result is a message from that agent to itself. Its
prompt calls it the result of the agent's own channel request, the chat shows it once as the incoming
card, and a restart during its turn queues it again one time, as for a teammate result. No result is
sent when one of the two agents was deleted. When the lead moves a request into an open
task, the request message gets the `taskId` of that task, and the cancelled routing task (it has
no owner) sends nothing; the open task sends the result. Each member task of a request with more
than one recipient has an owner, so each one sends its own result. The agent asks the members with `send_message`, whose answers come back. On desktop, a person can do the same by hand: "Send to channel" on a message of
an agent chat opens the channel with the message text in its composer. Attachments stay behind.

A workflow output with the target `chat-channel` posts its result as a note (`ChannelService.postNote`).
The note has the author kind `coordinator`, the id `workflow:<workflowId>`, the workflow title as its
name, and no task. It starts no task and no member answers it; the members read it later as channel
history. The released channel codecs already accept that author kind, so a joined client and a phone
decode the note. The step id gives the operation id, so a step that a restart resumes posts no second
note. A missing or an archived channel fails the step. Only this computer offers the target, and over
the Team API only an owner or admin can add or change one (`adminNodes` in `route-workflows.ts`).

A member can also change its channel when a person asks: `channel_add_member`,
`channel_remove_member`, `channel_set_instructions`, and `channel_list_routines`,
`channel_create_routine`, `channel_update_routine`, `channel_delete_routine` for the schedule
routines. They act only on the channel of the running task (`channel-management.ts`). The request
message of the root task must have a person as author. A routine run (author id `routine:<id>`),
an agent handoff (author id `agent:<agentId>`) and a request that only an agent wrote are refused, so untrusted run input cannot change the
channel. A member change is a `save` through the command queue, with the draft read from the stored
channel when its turn comes. The caller cannot remove itself or an owner of a task above its own,
and removing the lead clears the lead. An agent that a person adds must be one that person can chat
with, and one they remove must be one they can see: main answers `personAgentLevel` with the level
their own Team API save has (`HostService.channelPersonAgentLevel`). For a team member's request,
the routine tools do not list, make or change a one-time routine, which the Team API does not carry
(`HostService.channelPersonIsRemote`). A retried call finds the
receipt of its change and changes nothing again. Each change
writes a `channel-change` note in the same commit, with the agent as author and a source text that
names the agent, the change and the person. Clients show it as an activity row, and it is not
unread and not in the model packet.

`channel_cancel` lets a member cancel a run that it owns when a person asks, for example when a
newer request replaces it (`ChannelService.cancelOwnRun`). The `taskId` names the root task or one
of its subtasks, and the whole run ends: each task of the run that has not ended becomes
`cancelled`, running turns stop and queued deliveries are cancelled. Other runs, messages and files
stay. It has the same person-request rule as the tools above (`PERSON_CANCEL_REQUIRED`). It refuses,
with `accepted: false`, a run of another owner, the run of the caller's own task, a run that ended,
and a run that a task of another open run depends on, which would then wait for ever. A person can
stop those runs with the channel controls. The cancel goes through the command queue, keeps a
receipt for a retried call and writes one `channel-change` note. The `cancel` command of the
channel controls still accepts only a stopped or failed run. On desktop, each row of the
waiting-for-subtasks list above the composer has Stop, which sends the `stop` command for that
subtask. Its stopped-task card then offers Continue, Reassign and Cancel.

The lead of a channel can stop a task of another member of that channel (#17056), because an
agent that coordinates the channel found no way to stop a duplicate run, a request that a person
dropped, or a loop on a failing step. `openbot.interrupt_agent` takes the `taskId` of a running or
queued task of the target agent and a short reason. A lead stop always needs `taskId`: a call
without it stops no channel task, and its result lists the `stoppableTaskIds` of the target in
channels that the caller leads. `ChannelService.leadStop` checks, in the channel's command queue, that
the caller is the lead of that channel, that the channel is not archived, that the task belongs
to the target and has not stopped or ended, and that a reason is given. It then does what Stop
in the channel controls does: the task and its open subtasks become `paused` with the error
`channelTaskStoppedByLead`, their running turns stop and their queued deliveries are cancelled.
A `channel-change` note with the lead as author names the member, the task and the reason. The
tool sends the member no notice, and a `paused` task is not assigned again, so queued messages do
not start the work again; the member sees the stop in `stoppedTasks`. Only a person can continue,
reassign or cancel the task. A task in another channel, a task of the lead itself, and every other
case keep the earlier refusals. The receipt of the tool call keeps a retried call from writing a
second note.

Members can reply to each other (#4847). `channel_reply` takes the id of a message of another member
and a short text (`CHANNEL_REPLY_CHARACTERS`). It posts the text in the shared chat as a reply to
that message (`replyToMessageId`), and gives the author of that message one turn to answer: a child
task of the caller's task, with the reply as its request and instruction. The caller waits for it
as for `channel_assign`: the child is in `dependencies`, so the caller's turn ends `waiting` and the
caller continues with the answer. Without the wait, a member that had to agree on something answered
the person before the other member answered it. The answer of that turn shows as a reply to the
reply message (`capture`, and `channel_result`). Text that the caller writes after its reply in the
same turn folds into the steps of that turn, as text after `channel_result` does: models wrote "I
will report back" there, and the note showed after the answer. `channel-replies.ts`
finds a reply task by its request id prefix (`channel-reply-`), so the change adds no stored field,
no migration and no Team API field. A person's message that resumes a reply task gives it a new
request, so it becomes an ordinary task with the default expected result and answers that person. A
request allows `CHANNEL_REPLY_LIMIT` (2) member replies, counted from the reply tasks of each root
task of that request, whoever writes them: one message to two members shares one limit. A reply
task that fails lets the caller continue without the answer (`settled`), because a short question
must not hold the request until a person acts. `channel_result` is refused while a reply of the
task waits for its answer. `channel_reply` refuses, with
`accepted: false`, a reply after the caller's `channel_result`, in a run that ended, to a message of
a person or of the caller, to a streaming message, to a member that takes no work, and over the
limit. Each refusal tells the model not to mention it, because a model wrote one in the chat. Claude
gets a refusal of `channel_result` or `channel_reply` as a failed tool call, so Claude Code asks for
an answer when the turn then ends empty (see [Providers](providers.md)). The
reply text is agent text that reaches another agent, so its assignment starts with a line that
names the sender and says it is not the user, and a reply turn only answers: it cannot use
`channel_reply`, `channel_assign`, `channel_transfer`, `channel_cancel`, the channel memory tools or
the channel management tools. The commentary of a turn that posted a reply is left out of the
transcript that models read, as for a turn that posted a result or wrote a completed answer.

The channel controls stop and cancel a run with no message that a model reads, and a change note is
not in the packet. So each packet has `stoppedTasks`: the `paused` and `cancelled` tasks of the
recent messages that the member owns, or that run under work it owns (`channelWorkOwners`). Without
it, a lead said that it still waited for a subtask that a person had cancelled.

From its own chats, an agent can make and change channels: `create_channel` and `update_channel`
(`agent/channel-agent-tools.ts`). They set the name, title, instructions, members, lead, isolated
memory and picture (an icon on a hue, or an image file that `loadAvatarFile` reads before any
write), and archive or restore. `list_channels` with `archived: true` lists the archived channels.
The change is a `save` through the command queue (`ChannelService.agentSave`), with the draft read
from the stored channel when its turn comes, and the actor id `agent:<agentId>`. A new channel's id
comes from the tool call id, so a retried call makes no second channel. Members must exist and not
be hidden, and the lead must be a member; an icon removes an image, as in the channel settings.
These changes write no `channel-change` note. Outside a channel, they need a turn of only this
computer's user's messages, in the agent's own chat or in a side thread that the person opened or
branched (no routine or messaging link): an external chat, a routine run or an agent message can
carry text from outside, and the Team API checks a team member's agent access. Inside a channel task,
they need a task whose request this computer's user wrote (`ChannelService.requestedByLocalPerson`):
the same `channelRequester` check as the channel tools, which refuses a routine run, an agent's
request and a member reply, and also a team member. There, `update_channel` does not change the
task's own channel: the channel tools change it, write the note, and keep the caller's work from
stopping. Webhook routines still need the agent's own chat.

Channel work holds only the agent that does it. Each channel has its own mailbox lane
(`channelLane(channelId)`, from `StoredMessage.channelId`), and its execution thread is a side thread
in `ConversationRuntime`. So a channel turn runs beside the agent's own chat and its messaging
deliveries, as a task turn does (#4761). It gets the side-thread guidance. It keeps Computer Use
when the agent has it on, so a channel task can drive a desktop app without a step in the own chat.
The channel turn and the own chat can then drive the screen at the same time, as two agents can. An
agent runs one turn at a time in each channel, and turns in different channels at the same time, up
to its channel turn limit (`DrainScheduler.channelTurnLimit`: the parallel thread limit
`agentTaskLimit` less the running tasks, and at least 1). The scheduler, the `busy` hook and the
`channelTurnLimit` hook of `ChannelService` all use it. At that limit the
scheduler holds the other channel lanes (`channel-turn`), the channel `busy` hook starts no further
assignment, and the waiting task shows `agent-busy` with one channel where the agent works. The
limit counts channels with an active assignment, so two channels that start at the same time do not
go over it. The work of other agents does not hold it. A task end wakes `ChannelService` through
`turn-completed`, so a freed slot starts the waiting channel. A task counts each channel turn after
the first against the same limit. So one channel turn can always
run beside full tasks, as before, and the agent runs at most the limit plus one side turn. When the provider of the
agent runs one turn at a time (`concurrentTurns: false`), nothing runs in parallel: its chat and task
turns count as busy, and `ChannelService.mayDrain` holds its main lane during an active assignment. Only declared `browser` and `workspace:<path>` resources are
serialized: the same browser, or two workspaces where one path contains the other. An empty list,
`none`, and `host` (from an earlier version) reserve nothing. An assignment keeps the resources it
started with until it ends, and a task with an active assignment starts no second owner. An update
still waits for channel work on all of the host (`hasActiveWork`). These controls do not restrict
provider process privileges.

`ChannelService.taskWaits` gives the reason why each queued task waits, and the channel shows it
above the composer (#6067, #19371). `agent-busy` names the other channel where the owner works.
`channel-full` names the agents that hold the 2 places (`workingAgentIds`). `resource` names the
browser, or the last part of the folder path (`folderName`, never the full path), and the agent that
uses it first (`holderAgentId`): the agent of a running assignment in any channel, or of an older
queued task that the scheduler lets go first. A peer with `channel-task-waits-v2` (protocol 10) gets
these fields. A peer with only `channel-task-waits-v1` gets no `resource` wait and a `channel-full`
wait without names, as before. The host leaves out the names of agents that the viewer cannot see.
When the active assignments of a channel change, the other channels with a queued task that reserves
a resource are read again, so the note stays current.

`taskWaits` leaves out a task that waits because its owner, or the lead that must route it, is at a
usage limit (#24399). Each client makes this note itself, from the agent usage limits that it already
reads (`agent-usage-limit-v1` on a joined server), with `channelLimitWaits` in
`@openbot/team-client/channel-limit-waits`: "Waiting - {name} is at its usage limit until {reset}",
or the form with no time when the reset time is unknown or past. It takes each queued task whose root
task is not stopped and whose dependencies are all on the page and completed, and the agent of the
task (or the lead when the task has no owner). The notes above the composer and on the phone show
each text one time. The desktop shows the note under the request, or above the composer when the
request is not loaded, and
hides it only while the usage-limit card of that agent shows, so the note stays after "Wait for the
reset", with no ready backup model, and on a joined server. The web client shows it in the same
place. The phone shows it with the other wait notes above the composer. The host, the Team API and
the wait type do not change, so a host without `agent-usage-limit-v1` shows no note, as before. The
runtime snapshot lists the agents that wait for a limit; while an agent moves to a ready backup model,
the note can show for a moment.

A channel turn can use `ask_ui`, the plan card (`acknowledge_request`) and `html_render`. The
question, the card and the visual reply are copied into the channel, so each member who reads the
channel sees them and can answer. Screen capture in a channel turn always asks, also with Full
access, and the reason names the channel (`status.agent.screenCaptureChannel`). Messaging links
still refuse these tools. `history_search`, `history_read` and `start_task` stay refused in a
channel turn; `channel_history` gives the channel history.

A hidden lead does not route. When the user hides an agent, `ChannelService.releaseAgent` gives its
queued and starting assignments back to the channel. The task keeps its owner and gets a new
revision, so the work continues after restore or after a reassign. When an agent that owns waiting
channel work (`ownsWaitingWork`) reaches its usage limit, the agent moves to its backup model as for
its own chat. The model-switch marker shows in the agent chat and in each affected channel. When no
backup model is ready and the limit stops a task after the agent did work, the task keeps its
assignment and its saved work (`requeueForLimit` with `continueWork`), as a stopped turn of the
agent's own chat does. The held-queue cleanup does not give such a delivery back to the channel, and
the same model continues the task when the limit ends.

A one-time routine of a channel stays on this computer. The released Team API channel codec does
not accept its schedule, so desktop IPC allows it only on the local host.

Each turn receives bounded channel context: purpose, responsibilities, the current request, source
messages and replies, shared decisions, recent messages, and attachment references. A versioned
summary covers older messages, with a sequence and source IDs. Full messages remain retrievable.
The provider acceptance cursor records context delivery. Context packets remain self-contained so
provider replacement or compaction does not remove shared decisions. Unrelated server conversations
are available through paginated retrieval and are not inserted automatically. Agent memories keep
their existing meaning. A packet leaves out a member's thinking, and the commentary of a turn that
wrote a completed answer or posted a `channel_result` or a reply: the answer is what the turn says,
and the reader sees that commentary only as folded steps above it (#5296). A turn with no completed
answer keeps its commentary, because a turn that answers and then calls a tool has its answer there.
The member packet and the `channel_assign` tool say to do the assignment alone, and to assign only when
the person asks for another member or for help, or when a part clearly needs another member's role.

### How a channel keeps context

`ChannelHistory.prepare` (`src/backend/channel-history.ts`) makes the packet of each turn.

| Step | Value | Where |
| --- | --- | --- |
| Packet budget | 120,000 characters (`CONTEXT_CHARACTERS`) | `channel-history.ts` |
| Transcript part | budget / 4 (`TRANSCRIPT_SHARE`), newest first | `newest()` |
| Summary | after a turn and after each packet, in the background, when the recent messages are more than 0.75 of the transcript part (`AHEAD_SHARE`) of the agent's budget; it keeps the newest half of that part | `ChannelService.#summarizeAhead` |
| Assignment again at the end | when 2,000 characters or less | `REPEATED_ASSIGNMENT_CHARACTERS` |
| Provider compaction | at 80% of the context window, or before a turn whose input would fill it over 80% | `ContextCompaction` |
| `channel_history` page | 24,000 characters (`HISTORY_PAGE_CHARACTERS`); a longer message is cut at 16,000 | `boundedHistoryPage` |
| Handoff of an agent in the packet | 24,000 characters (`HANDOFF_INSTRUCTION_CHARACTERS`): 18,000 first and 6,000 last | `cutInstruction` |
| Instruction of a task this task waits for | 500 characters (`DEPENDENCY_INSTRUCTION_CHARACTERS`) | `channel-history.ts` |
| Compaction stops | after 2 compactions in a row that leave 70% or more; a `context_compaction_ineffective` notice. A session under 70% starts the count again | `ContextCompaction` |
| Compaction stops after failures | after 2 compactions in a row that fail or time out; a `context_compaction_stopped` notice. A completed compaction or a session under 80% starts the count again | `ContextCompaction` |
| Retry notice | at the 3rd provider retry; at 50% or more, a compaction before the next turn | `TurnLifecycle` |

- The packet starts with the current assignment. A short assignment comes again at the end, because
  a provider can cut a long message (#3630).
- `prepare` does not wait for a summary: a summary call can take up to 2 minutes, and a start could
  wait for two of them (#26039). It uses
  the last saved summary, and the transcript leaves out the older messages that do not fit, with a
  line that tells how to read them. The summary keeps the recent messages under the transcript part,
  so when it is current, a message is in the summary or in the transcript. Only when the oldest
  recent message still streams does the summary wait.
- The task facts in the packet have no instruction or expected result: the assignment block gives
  them.
- The summary block is reference only. The request messages of the task are always in "Referenced
  messages", not only in the summary (#3557).
- A delta has no replies of the member that gets it: its session already has them (#3905). It has no
  fixed rules, and it has the channel facts only when they changed since the packet before it (#3380).
- A request that is the assignment is in the packet once: its transcript row refers to "Current
  assignment". A handoff of an agent over 24,000 characters is cut, with a line that gives the
  `channel_history` `messageId` and `offset` of the rest.
- `channel_history` gives a page of about 24,000 characters at most. A message over 16,000 characters
  is cut in the page and named in `cutMessages`; a read with its `messageId` and `offset` gives the
  next part.
- `channel_history` also takes `after`, `before`, `taskIds` and `excludeTaskIds`, with the same
  meaning as `historyScope`. The host filters before any text goes to the model
  (`historyVisibility`, `channel-history-scope.ts`). A filtered read checks at most 2,000 messages
  (`CHANNEL_HISTORY_SCAN_LIMIT`); `olderCursor` continues from the last checked message.
- Before a turn, the drain gives `ContextCompaction.expectInput` the size of the message text (4
  characters a token). Attachments and images are not in this estimate. When the last usage and that
  text are over 80% of the window, the session compacts first.
- A channel with no lead summarizes with the model of the member that gets the packet.
- A change to `supersededAt` only does not reset the summary or the contexts. A text edit resets them
  (#3761).
- The summary uses the lead's provider. `backgroundModel` (`src/backend/agent/background-model.ts`)
  selects the provider's default model when its price is lower than the lead's model, as a memory
  review does. When the lead's provider or model is not available, the summary uses the model of
  another visible member (#3957).
- An isolated channel (`Channel.isolated`, off by default, in `channel_json`, so no migration) keeps
  what its members learn there (#4332). `OpenBotToolRouter` saves `openbot.remember` of a channel turn
  as a channel memory (`channel_remember`), and refuses a `memoryId`, so a channel cannot change an
  agent memory. Agent memories still reach the channel. The packet gives `isolated: true` in the
  channel facts with a rule line, and a line when a person turns it off. A save without the field
  keeps the stored value, so a client from before it does not turn it off. The agent import archive
  (`src/main/agent-import-manifest.ts`) has no field for it, so an imported channel starts with it off.
- The folders of a channel (`Channel.folders`, at most 8 host paths, in `channel_json`, so no
  migration) let each member agent change files and run commands there (#3711). `setChannelFolderSource`
  in `src/backend/agent/workspace-sandbox.ts` feeds `effectiveAgentFolders`, which adds the folders of
  each channel that an agent is a member of to its own folders. The writable roots, the attachment
  gateway and the workspace file access use it, so the folders also apply to the agent's own chats and
  tasks. `ChannelStore` keeps the member folders in a cache. A projection or a delete clears it only
  when the folders, the member list or the archived state of a channel change, and then the member
  agents unload their loaded threads, as for an agent folder change. A row that does not decode gives
  no folders. The packet gives the folders in the channel facts with a rule line, and a line when the
  last folder is removed. `src/main/channel-folders.ts` checks a folder as the
  agent folder picker does: it refuses the app data, the OpenBot folder, a disk root, and a folder that
  holds the shared folder or a member workspace. A save of the channel draft keeps the folders. The
  Team API channel records do not send the paths. The instance transfer and the agent import archive
  do not move them, because the paths belong to the old computer; agent folders do the same.
- The Browser setting of a channel (`Channel.browser`, in `channel_json`, so no migration) says which
  members can use the browser there (#4135): every member (absent, or `{ kind: "members" }`), one
  member (`{ kind: "member", agentId }`), or no member (`{ kind: "none" }`). `OpenBotToolRouter`
  refuses an `openbot_browser` call of a channel thread that the setting forbids, and the answer tells
  the agent to give the browser step to the browser member with `channel_assign`. The packet gives
  `browser` in the channel facts with a rule line for each member, and a line when a person gives the
  browser to every member again. A save without the field keeps the stored value. A value that this
  version cannot read, or that names an agent that is not a member, reads as no member: the setting
  limits access, so it fails closed. A save that removes the browser member also sets no member
  (`withBrowserMember`), and no other member gets the browser in its place.
- The channel side panel has the Settings, Browser and Files panes. The Browser pane shows the tabs
  that the members' channel threads own (`ChannelSummary.threads`). A new tab opens for the browser
  member's channel thread (else the lead's, else the first member's), so that member can use it under
  the host's thread rule for tabs. When no member can use the browser, or the member has no channel
  thread yet, the pane shows only the tabs that exist. The Files pane reads the `channel` storage
  scope: the files of the channel's messages, as the chat Files pane reads one conversation. Voice and
  the side question stay in agent chats.
- After a turn and after each packet, a channel starts one background summary when none runs. The
  next packet uses it when it is saved. After a turn, it does not start when it would take the last
  generation slot of `ProfileClients`. A packet starts it also then, with the budget of its agent,
  and with that agent when the channel has no lead. A deleted channel stops the summary. It uses the member's
  reasoning effort only on the member's own model.
- The log line "A channel packet was prepared." gives the size of each part (`packetParts`,
  `deltaParts`): assignment, memories, summary, referenced messages, transcript, and the count of
  kept and left-out messages. `otherCharacters` is the rest: the rules and the JSON facts. It never
  contains message text.

The channel copies the assistant rows of a member's execution thread. The first rows of a turn go
to the running assignment before it knows the turn id; a row of another turn does not. A new row
of an assignment that has ended is not copied: a turn sends its final rows before it completes, and
after a restart the provider history import can write an old turn again with new row ids. An empty
row is not copied until its first text arrives.

Task revisions prevent an old assignment from completing a corrected request. The stored request
keeps its own text and files: only its first dispatch converts the attachment drafts, and a later
dispatch of the same request sends the stored copies again. Stop pauses a task and its descendants,
interrupts active work, and sets the reason `channelTaskStopped`. The clients show Continue and
Reassign for a paused task that has a reason. A turn that ends interrupted gets the same reason. An
archive pauses work with no reason; a restore gives those tasks the stop reason. Startup gives the
stop reason to a paused task with no reason in a channel that is not archived: older versions stopped
with no reason. Reassign waits for the old assignment to finish stopping. Cancel ends a stopped or
failed task: it sets every open task of the same root to `cancelled`, interrupts active work, and
keeps the messages. A parent waits for each task that it delegated, so a cancel always ends the whole
run, and a cancelled routine run records `cancelled`. The host refuses Cancel for a task that is not
stopped or failed. The clients show Cancel without a confirmation, once for each run, and only on a
host that advertises `channel-task-cancel-v1`; a host rejects `cancel` from a peer without it. Restart
recovery checks accepted provider work before retrying. Unknown outcomes require attention.
Command, assignment, and result IDs prevent duplicate dispatch and visible results; external side
effects do not have an exactly-once guarantee.

Desktop IPC and remote desktop transports expose `channel-chats-v1` as an optional capability with
separate payload codecs. Released Team API adapters keep their existing meaning. A host advertises
the capability only when its channel service is connected. When a host does not advertise
`channel-chats-v1`, the renderer hides the channel controls in the sidebar, search and schedule. On desktop and in the web
client, a `channels-changed` event of the open channel reads the list and the page; an event of
another channel reads only the list. The six channels the reader left last keep their page, so a
visit shows it at once while the read brings it up to date; a change in such a channel drops its page.
A stopped-task card names the owner and the start of the request, so several cards differ (#5413). For a run that the assignment limit stopped, the card compares the reason with `CHANNEL_ASSIGNMENT_LIMIT_ERROR` and names the members that passed the work between them. Saved tasks and every host version keep that exact English. The mobile app still shows the English reason. The account API and Signal service add no channel storage or routing.

Mobile shows channels only on a host that advertises `channel-chats-v1`, and Delete and Restore only
with `channel-delete-v1`, and Cancel task only with `channel-task-cancel-v1`. It uses the same host channel IDs and commands. The host database stores
channel settings, members, messages, memories, routines, and read positions. Mobile keeps the channel
list and the latest 50 messages of each opened channel in its encrypted workspace copy
(`workspace-cache.ts`) and shows them after a start, before the host answers. The host list then
replaces them. Reconnect loads the host list again. `channels-changed` events refresh the list and
open channel history, with one request sequence per host and one pending refresh for an event burst.
Closing a channel retains a short message window (up to 50 messages), as single chats do,
and releases larger windows. Only open channels refresh their history. Server removal discards its cached channels and late
responses. The mobile chat list and message history use virtualized lists. Channel member selection
uses static avatar thumbnails without activity subscriptions or animation timers. Channels appear
next to agents in the same list, with up to four static member avatars that fade when the host
is offline. Channel pins share the existing pinned grid and 16-chat limit; local preferences
preserve agent pins and channel pins separately. A host with `sidebar-pins-v1` keeps both in one list
for all devices of the user (see [servers](servers.md)). Hide removes a channel from the home list and
unpins it; the shared Hidden chats sheet restores it. Channel and agent pinning use the same
measured overlay movement, with static folder artwork for channels. Agent and channel screens
use the same mobile `ChatView`, header, message list, reply gestures, composer, camera, and keyboard
motion. Their data adapters provide history, sending, and read positions; channels also provide
author labels and task actions. Channel send retries keep their operation ID and uploaded files.
A channel message shows plan cards and `ask_ui` questions as an agent chat does; it has no reactions,
because the reaction route is an agent route. A channel send is done when the host accepts its
operation: the host stores a repeated operation once. The send then reads the history of an open
channel, so the host's row replaces the phone's own; a failed read is not a failed send, and a closed
channel reads its history when it opens. A channel message that an app before channels came back
kept aside in `messages.unreadable-<time>.json` stays there.

On a host with `channel-isolation-v1`, each channel record and the draft of a `save` carry `isolated`,
the "Keep memories in this channel" setting. The channels-v1 codec drops the field, so a joined
server or the browser client shows the switch only when the host advertises the capability (#5380).
A save without the field keeps the stored value, so a phone or an older client does not turn it off.

On a host with `channel-folders-v1`, an owner or an admin reads, adds and removes the folders of a
channel through the admin routes (`/v1/admin/channels/folders`, `/add`, `/remove`, `/browse`). The
channel records do not carry the paths. A joined server, the browser client and the phone show the
Folders row of the channel settings only to an owner or an admin of a host that advertises it.

On a host with `channel-browser-v1`, each channel record and the draft of a `save` carry `browser`, in
the same way. A joined server or the browser client shows the Browser select only when the host
advertises the capability. The phone does not show the setting, and its saves do not change it. On a
host with `storage-channel-v1`, `POST /v1/storage/channel-files` answers the file rows of one channel
for the Files pane. Every member who sees the channel can read them; a hidden channel gets 404, as
`POST /v1/channels/read` does.

On a host with `channel-picture-v1`, each channel record carries its picture: `icon` and the
`openbot-avatar://channel/` `imageUrl`, which names only the image version. A `save` draft can carry
`icon`; absent keeps the stored icon, and null removes it. `/v1/channels/image?channelId=` reads the
image bytes by version (`GET`), sets them (`PUT`) and removes them (`DELETE`). The phone keeps the
images beside the agent photos in its cache and edits the picture in Channel info, as the desktop
channel settings do. The browser client cannot open the host URL, so it reads the bytes of each
version into a data URL. A joined desktop changes the URL to `openbot-remote-avatar://<server>/channel/<id>`,
which reads the same route. Both clients set the icon and the image as the phone does.

On a host with `channel-attention-v1`, each channel summary names the threads of its members. The
channel then shows the approvals and browser steps of those threads, and the agent's own chat does
not. An older host gives no threads: the channel shows the approvals of the members that run one of
its tasks, as before. A member with a request in the channel shows as waiting there, with the reason
of the request. The agent's own chat does not show a turn of another thread (the activity keeps the
`threadId` of its events); for a channel thread, a card under the chat names the channel and opens it. Its home row says that it waits
in that channel in place of its last message (`useWaitingChannel`).
The channel header always has the browser button. It opens the browser of the member that asks for
a browser step, else of the lead, else of the first member. In a channel with more than one member,
the agent in the browser header is a glass button with a menu that switches to the browser of any
member. The Deleted channels sheet restores a channel (`restore`) for the people who
can delete one. The phone has no local notifications of channel replies: a host sends a notification
only while the phone is away (see iPhone notifications). A tap on a notification whose thread is a
channel thread opens the channel, when the phone has the channel list of that server.

Mobile channel settings use one native sheet with a nested stack for memories and routines. The
memory and routine editors share their controls with agent settings and use channel API operations.
Channel settings have no provider or model controls because each member retains its own runtime.
No account API, Signal, IPC contract, or database migration changes are required for mobile channels.

## Messaging connections

The agents of a computer can answer in an external chat platform: Slack, Discord (see **Discord**
below), Telegram and WhatsApp (see **WhatsApp** below). [messaging.md](../messaging.md) has the setup, the limits and how to add a
platform. Every workspace
installs the one OpenBot Slack app (`apps/slack-app`), and the workspace is linked to the host that
connected it. People mention @OpenBot or send it a direct message. The workspace's Slack Orchestrator,
an agent that the connect dialog adds, receives each new conversation, asks its teammates and posts
the answer. Every answer comes from OpenBot.

- **Install.** The desktop asks `POST /v2/slack/authorize` for Slack's install URL, with a one-use host
  key. The Worker exchanges the code at `/v2/slack/callback`, because the app's client secret lives
  there. It links the workspace to the host in D1 (`slack_workspace_routes`: team, host, account; no
  token) and seals the bot token to the host key (`@openbot/contracts/slack-workspace-grant`). The
  page `/slack/connect` opens `openbot://slack-workspace`. Only the account that linked a workspace
  can move it to another of its hosts; another account gets `slack_workspace_taken`.
- **Events.** Slack posts every workspace's events and button presses to one URL,
  `https://hooks.openbot.run/v1/slack/events` (the development app: `signal.openbot.run`). Signal checks Slack's signature with the app's
  signing secret, answers `url_verification`, and reads only the app ID, the workspace ID, the event
  type and, for `app_uninstalled`, the event time. Each
  signing secret is bound to its app, and a route is one app in one workspace, so the production and
  development apps can share a workspace. It passes the exact body to the `ingress` socket (`SignalIngress` in main, a plain `ws` client: no WebRTC, so no hidden
  window) that holds a route ticket for that workspace, and returns the host's answer within 2.5 s,
  or 503 so that Slack sends it again. The route ticket is an ES256 JWT that `apps/auth-api` signs
  with its own key for a host that proves its machine token. It names only the workspaces that D1
  links to that host, expires after 5 minutes, and the host asks for a new one each time the socket
  connects. Each workspace in the ticket carries the time D1 linked it. When a workspace is unlinked
  or moved, the Worker sends Signal `slack-route-revoked` through the signed auth-event outbox:
  Signal drops the route and refuses tickets with that link or an older one, so a host that lost the
  workspace cannot keep it with the ticket it holds. Signal keeps these revocations in memory, so for
  a route ticket issued before it started (its `iat`, with 60 s for clock skew, or a ticket with no
  `iat`) it asks the Worker (`/v2/remote/slack-route/validate`, signed like
  `/v2/remote/resume/validate`) which links of the ticket D1 still has. A route ticket issued after
  the start gets no extra check. Discord, Telegram and webhook route tickets use the same rule. The host trusts a delivery because Signal checked the signature; no host has the
  signing secret.
- **Uninstall.** When Slack sends `app_uninstalled`, Signal first passes the event to the host as
  usual. Then it asks the account service to unlink the
  workspace (`/v2/remote/slack-route/removed`, signed), also when no host took the event. The
  account service deletes only a link older than the event time, so a late or repeated event does
  not remove a new install, and it sends `slack-route-revoked`. When the account service does not
  confirm, Signal answers 503 and Slack sends the event again. When no host took the event, the
  answer stays 503 after the release, and the release of a repeated event changes nothing. A release
  continues when Slack closes the request. An account service without the route
  answers 404, and Signal keeps the old behavior. So a host that is offline when the app is removed
  does not keep the workspace, and another account can connect it.
- **Not linked.** The account service names the workspace IDs beside the ticket, and the host keeps
  them for the open socket (`SignalIngress.onLinkedRoutes`). A workspace connection that is not in them
  reports `not_linked`, not `connected`: Signal sends its events to another host, such as after the
  workspace moved or the saved settings were copied to a new server. It is not fatal and unlinks
  nothing. Reconnect opens the Slack install page, which links the workspace to this host. A new
  workspace opens a new socket before its connection starts, so an older list does not judge it.

Telegram uses the same socket with one difference: one OpenBot bot serves every user, so its token
must not reach any host. Only Signal has it (`TELEGRAM_BOT_TOKENS`), and the contract is
`@openbot/contracts/signal-protocol/telegram-route`.

- **Link.** A connection is one chat. The desktop asks `POST /v2/remote/hosts/<id>/telegram-link`
  (machine token) for a one-use code, and opens `t.me/<bot>?startgroup=<code>` or `?start=<code>`.
  Telegram sends `/start <code>` in the chat that adds the bot. Signal asks the Worker
  (`/v2/remote/telegram-route/link`, signed) to link the chat to the host of the code
  (`telegram_chat_routes`, `telegram_link_codes`: hashes only, no chat name), routes the chat to that
  host's socket at once, and passes the update on with `linked: true`; the host makes the
  connection only on that flag, because anyone in a routed chat can send a `/start` with any code.
  The open code holds the host's socket until the link or its expiry, as no connection may hold it. In a
  direct chat only its Telegram user can send the code, so a valid code of another account moves the
  chat to that account; the Worker sends `telegram-route-revoked` for the old route, and the old host
  shows the chat as not linked. A stale claim, for example after a Disconnect that could not reach the
  Worker, then cannot block the user. When
  the Worker refuses the link (`telegram_chat_taken` for a group of another account, `telegram_chat_limit`,
  `telegram_link_invalid` for an expired or used code) or does not answer, Signal does not pass the
  update on. It posts one `status.messaging.telegramLink*` reply in the chat, at most once in 30 s for
  each chat and reason: a generic text in a group (the try-again text when the Worker did not answer),
  the reason in a direct chat. The host gets nothing, so the
  OpenBot dialog keeps waiting until the user closes it.
- **Updates.** Telegram posts to `https://hooks.openbot.run/v1/telegram/updates/<bot ID>` with a
  secret header that Signal derives for each bot. Signal reads only the chat ID, a link code and a
  callback query ID, and sends `telegram-delivery` to the socket that holds the chat. It always
  answers 200: Telegram would hold back the bot's other chats behind one offline host. When the
  route lookup (`/v2/remote/route-wake`) answers `hostId: null`, the chat has no link: a direct
  message, a mention or a command there gets one `status.messaging.telegramNotLinked` notice from
  Signal, at most once a day for each chat. A failed lookup, or a chat that this Signal saw linked,
  revoked or named in a route ticket, gets none. The Telegram
  route ticket (`telegramRoute` in the hello, audience `openbot-telegram-route`, the Slack route key)
  and `telegram-route-revoked` work as the Slack ones do. A chat that is not in the ticket's chat list
  reports `not_linked` as a Slack workspace does, and Reconnect opens a new link for the chat. A chat
  that Signal links on the open socket joins the socket's list at once.
- **Calls.** The host sends `telegram-call` only to a Signal whose `ready` names the `telegram`
  capability, because Signal closes a socket on a frame it does not know. Signal accepts only the
  methods and parameters of `TelegramCallParams`, as strict objects, only for a chat routed to that
  socket, and `answerCallbackQuery` only for a press it delivered to it. It returns only message IDs
  and tokens. `getFile` and `sendDocument` give signed one-use tokens for
  `GET /v1/telegram/files/<token>` and `POST /v1/telegram/uploads/<token>` (20 MB).
- **Conversations.** In a supergroup, each reply chain is one conversation: Telegram gives it a
  `message_thread_id`, the ID of its first message. A forum topic is one conversation, a direct chat
  is one, and a basic group finds the chain in an in-memory reply map, which a restart forgets. A
  mention starts or continues a conversation; a reply without a mention continues only a linked one.
  Telegram has no history API, so `TelegramChatState` keeps the names and last messages it saw, in
  memory. One Telegram Orchestrator (`telegram-orchestrator.ts`) answers every chat. A new
  conversation in a group goes first to the workflows' Telegram triggers; a message that starts a run
  does not go to the orchestrator ([events.md](events.md#workflow-telegram-triggers)).

The code has two halves. `MessagingThreads` (`src/backend/messaging/`) is built by `AgentService`
beside `ChannelService` and knows no platform. `MessagingService` is built in the main process and
owns the live connections, through one `MessagingDriver` per platform: an adapter for its API and a
transport for its events. `messaging-types.ts` is the seam; the core never reads a platform payload.

- **Storage.** Migration 25 adds `projection_messaging_connections` (one per workspace, with its
  orchestrator agent) and `projection_messaging_threads` (one per external conversation, with the
  agent that answers it).
  Tokens are not in the database: `MessagingCredentialStore` keeps the bot token encrypted by
  `safeStorage`, keyed by connection, and only its state crosses IPC. Migration 36 adds
  `projection_messaging_memories`, the facts of each connection (`MessagingMemoryStore`, the same
  `MemoryStore` as agent and channel memories, with a connection for an owner). No code deletes a
  connection, so the table has no cascade: disconnect keeps the facts.
- **Orchestrator.** A message in a thread that has a link goes to the link's agent. A new conversation
  goes to the workspace's orchestrator; without one, Slack is told that no agent answers. The
  orchestrator is a normal agent (`slack-orchestrator.ts`): its description is its standing remit, and
  it starts with five memories, which are facts only, because the model reads memories as data. It
  gives work to one teammate with `send_message`; the request carries `messagingReturn`, so the
  teammate's answer runs as a follow-up turn in the same Slack thread. A turn that only asked a
  teammate posts a status from `MessagingThreads.teammateRequests`. It names the teammate when one
  teammate has the request, for example "Teammate Sales is working on it". It says that the teammate
  starts after its current work when the request waits behind other work: an active delivery in its
  lane, other work first in the queue (also a request from an earlier chat message), or a drain
  scheduler hold for other work. It goes in the
  sidebar's Integrations section, which `MessagingService` creates the first time; the renderer shows
  that section collapsed. A disconnect deletes the orchestrator that no other connected place uses
  (`AgentService.deleteAgent`, which also removes its links), and then the section when no agent is
  assigned to it. It checks first that the agent can be deleted, so a busy orchestrator stops the
  disconnect before the token is revoked or the place unlinked.
- **Execution threads.** Each Slack thread is a link with its own execution thread in
  `projection_threads`, as a channel-agent pair is. A direct message is answered in a thread under
  it, so each one is its own conversation. `MessagingThreads.event` takes that thread's conversation
  and turn events, so the public chat, the renderer and Team peers never see them. Approvals still
  reach the host.
- **Workflows.** Before a channel mention that is not in a linked thread goes to the orchestrator,
  `MessagingService` gives it to `Workflows.receiveSlack`. A matched Slack trigger takes the mention,
  and no agent conversation starts. A Slack output replies, posts or reacts through
  `MessagingThreads.slackSend`. See [Workflow Slack triggers](events.md#workflow-slack-triggers).
- **Deliveries.** An external message is a mailbox message from `user` with a `messaging` origin
  (link, author, platform message). No new sender kind, so the frozen Team protocol codecs are
  unchanged. The queue and the public chat hide it like channel work. A request the agent sends from
  a Slack turn carries `messagingReturn`, the origin of that turn; `MailboxStore.enqueue` gives the
  answer to it that origin as `messaging`, so the answer runs in the same execution thread, and its
  turn posts to Slack as a follow-up. These deliveries run in one lane of the agent,
  `MESSAGING_LANE`, beside its own chat: a turn of the own chat, such as one that waits on a card,
  does not hold external messages (#9890). The external conversations still run one turn at a time.
  A conversation whose thread is also the agent's own chat (#2120), and each conversation of an agent
  whose provider runs one turn at a time, keep the own chat's lane (`MailboxStore.useMessagingLane`).
  `DrainScheduler` asks `MessagingThreads.prepare` for the thread and the prompt, which frames the text as external input and adds earlier messages of the thread
  and the connection's facts, rebuilt each turn, so a new fact needs no provider-thread reload.
  `MessagingService.#receive` names each user mention (`InboundMessage.mentionedUserIds`) with the
  adapter's name cache; the adapters do the same for context messages.
- **Tools.** `messaging_remember`, `messaging_forget_memory` and `messaging_history` are deferred
  `openbot` tools. `OpenBotToolRouter` finds the link from the calling turn's execution thread and
  refuses a call from any other thread; no argument names a connection or a channel. The history
  tool calls the adapter's `recent` through `MessagingThreads.setHistorySource`. A fact is not saved
  from a direct message. The two outbound tools, `messaging_list_places` and `messaging_post`, are
  the exception: the router passes them to `MessagingThreads.outboundTool` from any thread, their
  arguments name an enabled connection and a place, and `MessagingService` answers them through
  `MessagingThreads.setOutbound` with the adapter's `places` and `postAnswer`, after `redactPostText`
  (key formats: private keys, Bearer and Authorization values, link passwords, webhook links, known
  key prefixes and JWTs; a registered secret only as a whole token, so a saved value inside a word,
  an email address or a domain stays, because a match inside a word hides normal text; labeled
  passwords that are not registered and email addresses stay).
  `messaging_change_post` goes the same way to the adapter's `changePost`. `MailboxStore.turnTrace`
  follows the turn's deliveries back through teammates. The call is refused when a part has no known
  start, or when a part is a routine or workflow delivery: a routine does not record who asked for
  it. Each external chat origin must be of the same connection, and
  its author must have Manage Threads in the place (`canChangePosts`). A turn of a linked thread with
  no origin is refused.
  A `messaging_history` call that names a connection and a place goes the same way
  (`isMessagingOutboundCall`): `MessagingService` reads the adapter's `recent` only for a place that
  `places` lists. `outboundTool` refuses this read in a thread that has a messaging link, and in a
  turn with a delivery that has a `messaging` origin or a `messagingReturn`, or that an agent sent
  from such a turn (`MailboxStore.turnServesExternalChat` follows the chain of requests), so a
  person in an external chat cannot make an agent or a teammate in the chain read a different place.
  A Slack post with live user mentions (`slackPingedUsers`) stores one `projection_messaging_pings`
  row for each person, with the calling agent and the redacted post, unless a person's mention opened
  the thread. In a thread with pings, a reply without a mention counts only from a pinged person,
  also after the link exists: the first one skips the workflows and goes to the orchestrator with the
  post as its `replyTo`. An answer in such a thread that pings people records them too
  (`MessagingThreads.recordPings`). Deleting an agent deletes the pings of its threads and its pings of threads
  that no reply opened. A thread `message` event that mentions OpenBot is
  left to its `app_mention` event, so the order of the two events does not decide the route.
- **Quiet answer.** In Slack threads the guidance lets the agent answer only `NO_REPLY` when a
  message needs no answer. In WhatsApp chats it does so when the agent must not answer, for example
  when its instructions say not to answer a contact. `finalPost` then keeps the reaction and posts
  nothing, and the adapter's `remove` deletes the status post. An adapter without `remove` edits it
  to the no-answer text.
- **Quiet end.** On a personal WhatsApp number, a post in another person's chat shows as the
  owner's own message (`WhatsAppConnect.postsAsOwner`). There OpenBot posts no waiting or
  "Working on it…" post: WhatsApp shows "This message was deleted" for each deleted post, and a
  quiet answer would delete it. The reactions show the progress, and the answer comes as a new
  message. A request that fails or stops keeps its reaction and posts no "could not finish" or
  "Stopped." text, also when a restart ends the request. The failure shows in OpenBot. A status
  post that an earlier version made is still deleted at the end. When a later part of an answer
  that replaced such a post fails, the WhatsApp adapter reports `WhatsAppAnswerPartlySent`: the
  post holds the first part, so OpenBot leaves it. The owner's "Message yourself" chat, a number
  only for OpenBot, Slack, Telegram and Discord still get the status post and the text.
- **Order.** The external conversations of an agent run one turn at a time in `MESSAGING_LANE`, beside
  its own chat. On a provider that runs one turn at a time (`concurrentTurns: false`) they keep the own
  chat's lane, so Slack requests wait behind the agent's own work, in queue order, and behind its
  channel work. A waiting request gets a waiting post in its Slack thread.
- **Replies.** `MessagingThreads` reports each turn start and end. `MessagingService` posts a status
  with a Stop button, replaces it with the answer, uploads the files the agent attached, and sets
  reactions. It serializes the posts of one conversation, so a fast turn cannot race its status. No
  post names the agent.
- **Approvals and stop.** An approval of a messaging thread is also posted with buttons. Only the
  Slack user whose message started the turn can answer or stop it; the host can always answer. The
  button value is a random token that exists only in memory.
- **Channels.** When a connection starts, OpenBot joins every public channel it is not in
  (`conversations.list`, `conversations.join`, scope `channels:join`), so people can mention it with
  no invitation. It joins each new public channel on `channel_created`. A private channel needs
  `/invite`.
- **Deduplication.** An in-memory set drops a redelivered event at once; the mailbox idempotency key
  covers a restart, and a kept event that Signal sends again. Events that arrive while no socket is
  open are lost after Slack's retries, except for a hosted server that starts. A message that does
  not address OpenBot gets 200 from Signal and is lost at once; other events get 503. Slack turns
  off events for the whole app when more than 95% of deliveries fail for 60 minutes, and a computer
  that is off would otherwise fail every channel message of its workspace.
- **Screen.** **Marketplace → Apps → Slack** on the computer that runs the agents shows
  each workspace and its orchestrator, and a two-step dialog connects the workspace and adds the
  orchestrator on the model the user picks (`messaging:*`). A remote server shows no Slack page,
  because the install returns to the host's own browser. A live connection does not count as use:
  a hosted server sleeps, and Signal starts it for the next message that addresses OpenBot and keeps
  that message, sealed to the host, until the host connects
  ([Connector events](../hosted-servers.md#connector-events)). **Apps → Discord** is the same page for Discord
  (`SlackIntegrationPanel` with `platform="discord"`). **Apps → Telegram** has its own page
  (`TelegramIntegrationPanel`), with one row per chat and one orchestrator for all chats.

**Discord.** Every guild installs the one OpenBot Discord app (`apps/discord-app`), and a guild is a
connection with its own Discord Orchestrator (`discord-orchestrator.ts`). Discord pushes a bot's
messages only over its Gateway WebSocket, and the bot token cannot go to each host, so Signal holds
the token and does the platform work for the hosts:

- **Install.** As for Slack: `POST /v2/discord/authorize`, `/v2/discord/callback` (scope `bot`, the
  Worker exchanges the code, revokes the user token it gets, and links the guild in D1
  `discord_guild_routes`), the page `/discord/connect` and `openbot://discord-guild`. The sealed grant
  (`@openbot/contracts/discord-guild-grant`, on `host-grant.ts`) names the guild and holds no token.
  Another account gets `discord_guild_taken`.
- **Events.** Signal keeps one Gateway connection (`@discordjs/ws`) with the guilds, guild messages
  and direct messages intents, and no privileged intent. It passes on only a guild message that
  mentions the bot or the bot's own role, and a press of an OpenBot button, which it acknowledges to
  Discord at once. Discord makes that role, with the bot's name, when the bot joins a guild, and its
  autocomplete can choose it instead of the bot. Signal finds the role by its `tags.bot_id` in the
  guild and role events, and keeps only its ID in memory. It normalizes each message into
  `DiscordDelivery` (`@openbot/contracts/signal-protocol/discord-api`), takes the bot's own mention
  and role mention out, and sends a `discord-delivery` frame to the `ingress` socket that holds a
  Discord route ticket for the guild. The ticket mirrors the Slack one (audience
  `openbot-discord-route`, `/v2/remote/hosts/:id/discord-route`, `discord-route-revoked`,
  `/v2/remote/discord-route/validate`). The socket asks for a route only for the platforms whose
  connections hold it.
- **Removal.** When the bot leaves a guild, Signal drops its route and asks the account service to
  unlink it (`/v2/remote/discord-route/removed`, signed), so an offline host does not keep it. After
  the Gateway lists every guild of the bot, and every 30 minutes, Signal sends those guild IDs
  (`/v2/remote/discord-route/reconcile`), and the account service unlinks each link of another guild
  that is older than five minutes. It sends nothing while a Gateway shard is closed, because the list
  can miss a guild that installed the bot meanwhile. A route ticket that still names a guild the bot is not in is not
  routed. The `discord-session` frame lists the guilds
  routed to the socket; a host connection whose guild is not listed stops, and **Reconnect** starts
  the install again.
- **Calls.** After `ready`, Signal sends the socket a `discord-session` token. The host's adapter
  (`discord-driver.ts`) sends typed operations (`DiscordApiRequest`: post, edit, delete, react, list
  messages, names, a private reply to a button press, upload, change or delete a thread, and the
  permissions of a member in a channel) to `POST /v1/discord/api` with that bearer. `updateThread`
  and `deleteThread` read the channel first and change only a thread (types 10 to 12) of the routed
  guild; a pin and `appliedTags` need a forum or media parent, and each tag id must be one of its
  `available_tags`. `forumTags` gives those tags and whether the forum needs one; the host changes
  the agent's tag names to ids. `memberPermissions` computes the member's permissions
  from the guild owner, the roles and the overwrites of the channel, or of the thread's parent. Signal accepts an operation only for a guild routed to that socket, and only for a channel
  of that guild, and makes the call with `@discordjs/rest`. A new text post allows only user mentions,
  so it pings each user that it mentions, never a role or `@everyone`. Other posts and edits ping
  nobody. Attachments are signed CDN addresses, which the host downloads directly.
- **Conversations.** A conversation is a reply chain, keyed by its first message. Every OpenBot post
  replies to that message, so a reply to an OpenBot post names the conversation through the replied
  post's own reference. A direct message has no guild, so Signal answers it once with a fixed line.

**WhatsApp agent.** The default WhatsApp connection (platform `whatsapp-agent`) uses the WhatsApp
Agent Platform API with the API key of one WhatsApp agent
(`src/backend/messaging/whatsapp-agent/`). The key is the stored credential `whatsappAgentToken`. A new
row gets the workspace id `wa-` and the start of the key's SHA-256, saved in the credentials. A key that
is already saved connects to its row again, and a new key for a row (`replaceWorkspaceId`) keeps the row,
its agent and its conversations. A host keeps up to 5 rows (`WHATSAPP_AGENT_LIMIT`), as WhatsApp allows
5 agents.

- **Agent.** The user selects the OpenBot agent that answers when connecting. It is the connection's
  `orchestratorAgentId`. Disconnect deletes the key and never deletes the agent.
- **Transport.** `WhatsAppAgentTransport` long-polls `GET /updates` (first poll with timeout 0, then
  25 s). The connect step reads the newest offset first, so OpenBot does not answer the backlog. The
  next offset and the owner's WhatsApp id are saved in the credentials after each page, so a restart
  goes on from there. 401 stops the connection as `invalid_token`; 409 (a newer poll replaced this
  one) and 429 wait 60 s; other errors retry with a back-off up to 60 s.
- **Adapter.** Only the agent's creator can write, so every message is from the owner (`fromOwner`).
  The API has no edit, no delete and no history: OpenBot posts no "queued" or "working" status
  message. It posts only the busy text when it refuses a message because too many messages wait, so
  a refused message is never lost without a sign. On every chat app, a message that the queue
  limits refuse (2 open requests of the person, or 20 of the agent) joins the newest request of that
  person that still waits in the same chat, with its quote and mention: its
  text and files are added, and its id goes to `mergedMessageIds`, which gets the same end reaction
  (#26353). OpenBot refuses the message only when no request waits or the join breaks a limit, and
  then also adds a note (`status.messaging.requestRefused`) to the chat's execution thread, where the
  "not delivered" note goes. It marks a message read with a typing indicator in
  place of 👀, and keeps the last 200 messages in memory for
  `messaging_history`. Approvals use the "Reply 1 or 2" text of personal WhatsApp.
- **Files.** Uploads go through `POST /media`, downloads through `GET /media/<id>` and the returned
  URL, with the key, only from WhatsApp or Meta hosts, without redirects, and up to the size limit.

**WhatsApp (legacy).** A WhatsApp number links as a device of the host, so the host holds its own session and
no OpenBot service takes part: no Signal route, no account service row, no route ticket. A connection
is one linked number (`workspace_id` is the number in digits).

- **Client.** `packages/whatsapp` vendors Baileys v7.0.0-rc14 (MIT) without its copyleft parts
  (`libsignal`, `whatsapp-rust-bridge`); `src/signal/` is OpenBot's clean-room Signal code, and
  `signal-repository.ts` gives it to Baileys as its `SignalRepository`. See
  [packages/whatsapp/README.md](../../packages/whatsapp/README.md). The main bundle includes the
  vendor; type checks read it only through its generated declarations.
- **Store.** `WhatsAppAuthStore` keeps one SQLite file per number in `<userData>/whatsapp/`: the
  device's creds and Signal keys, the posts of the last day (for WhatsApp's retry receipts), a journal
  of received messages (30 minutes), the reply chains (7 days) and the WhatsApp Web version. Each value
  is AES-256-GCM sealed under a random key that `MessagingCredentialStore` keeps
  (`whatsappStoreKey`), with its table and row as additional data. The file is held in SQLite's
  exclusive locking mode while it is open, so a second process cannot take the same session.
  `openbot.db` stays the source of truth for the connection, its conversations and its memories.
- **Runtime.** `WhatsAppRuntime` keeps the open store, the `WhatsAppSession` and the in-memory chat
  state of each number. The driver's adapter and transport share them. A store stays open across a
  restart of its connection and closes when the messaging service stops.
- **Session.** `WhatsAppSession` owns the Baileys socket: no history sync, not online on connect,
  own posts not read back. A closed socket follows `closeDecision`: 401, 403 and 411 stop with
  `invalid_token` (the user links again); 440 stops with `error` (another client has the session;
  Reconnect takes it back); 515 restarts at once; others retry with backoff from 2 to 30 seconds with
  jitter. A watchdog reconnects a socket that is silent for 90 seconds. Keep-alive replies do not
  prove that WhatsApp still delivers messages: a Baileys handler that stalls holds its ack, and
  WhatsApp then holds the messages (Baileys issue #2491). So the vendored Baileys reports when each
  node handler starts and ends (`openbot:node`), and the session also reconnects when a handler runs
  for 5 minutes. The first socket after a link is not checked: its history and app-state sync can take
  that long. After the third stalled handler in an hour, the session drops the socket and shows
  `error` until Reconnect or a wake of the computer. When WhatsApp does not confirm a post within 10
  seconds after the send, and no other post waits for its ack, the session reconnects too; this does
  not count as a stall. Routine results and the agent's `messaging_post` tool set
  `WhatsAppPostNeedsConfirmation`: a part of such a post that WhatsApp does not confirm in those 10
  seconds fails with `WhatsAppPostUnconfirmed` (`not_confirmed`) after OpenBot sends the other parts.
  The routine run history shows it as uncertain with Send again, not as sent, and `messaging_post`
  tells the agent that WhatsApp did not confirm it, so the agent asks the user to check the chat.
  OpenBot still keeps the post in the chat history, its thread and the agent's ping, so a post that
  arrives late is in the agent's context and a reply to it reaches the agent. OpenBot does not send it
  again by itself, so a post that arrives late is not doubled. File uploads and other posts still count
  as sent after a slow ack. Posts wait up to 5 minutes
  for the socket, keep at least a second between posts to one chat, and get their message id before
  the send, so an echo in the owner's own chat is never read as a request.
- **Link.** `WhatsAppConnect` pairs a new device in a new store (QR code, or a pairing code for a
  phone number); the page reads the link state about every second. When the device opens, the store
  becomes the connection's store, the store of an earlier device of the number is deleted, and the
  connection starts.
- **Senders.** `whatsapp-senders.ts` applies the rules before anything shows that a message was seen.
  The owner's own chat always counts. On the owner's personal number (the default) nobody else counts
  unless the owner allowed them, and OpenBot never writes to anyone first. On a number used only by
  OpenBot, an unknown direct sender gets one pairing code; at most three requests wait, for an hour,
  in memory. Groups count only when allowed (migration 51, `projection_messaging_allowed_senders`).
- **Messages.** `whatsapp-events.ts` turns a message into an `InboundMessage`: a direct chat is
  keyed by the phone number (LID forms are mapped through `remoteJidAlt`, `participantAlt` and the
  LID mapping), is one conversation (`dm`), and in a group a mention starts a conversation keyed by
  its message id and a reply continues it. The transport reads messages one at a time, journals each
  before it hands it on and joins a burst of short messages of one person. A crash replays the journal;
  the mailbox idempotency key drops a copy. Approvals are numbered text answers (`1`, `2`), matched to
  the quoted menu or the newest one of the conversation.
- **Saved history.** WhatsApp sends no history to a linked device. `WhatsAppArchive` saves each
  message of an allowed chat, also one that does not mention the number, in
  `projection_messaging_history` (migration 62, `MessagingHistoryStore`), and downloads its file one at
  a time to `<userData>/whatsapp/files/<connection id>/`. `seq` keeps the arrival order. The context of
  a conversation, `messaging_history` and its `query` and `before` filter read the table, and a turn's
  download copies the saved file, and waits for the download at arrival when it did not finish. A
  download stops after 10 minutes or when the connection closes. The copies of one connection stay
  under 2 GB (`trimFiles`, the oldest first, by the size on disk). A delete for everyone deletes the row
  and its copy, and an edit changes the text, only when the sender is the saved `author_id`: the sender
  chooses the message id. A group admin's delete of another person's message is not followed. `MessagingService` deletes the rows and copies older than 90 days at start and
  each hour, also those of a number that is off; a disconnect deletes all of them for the connection.
  `messaging_history` gives each WhatsApp message a `direction` from the saved `author_id`: `outgoing`
  when it is the linked number (the owner's messages from any device and OpenBot's posts), else
  `incoming`. The number's own chat and a row with an empty `author_id` get none.
- **Joined servers.** `connectors-v1` and `routine-results-v1` stay as released: a host leaves
  WhatsApp out of both, and the desktop IPC endpoints `messaging:*-whatsapp-*` are local only. A client
  that sends `routine-results-whatsapp-v1` also gets the WhatsApp numbers in the routine-results
  options, so a routine or a workflow on a joined server can send to WhatsApp. A client without it
  gets `destination: null` for a WhatsApp destination.

## Mobile chat queue

Mobile reads the host queue, applies `queue-changed` snapshots, and refreshes active queue
queries on `queue-invalidated` events. Both events cancel earlier reads before they update the cache. It does not
run a second delivery loop. Queued and cancelled deliveries stay outside the chat transcript.
The panel uses a bounded virtualized list and one glass surface with a bottom-anchored
transition that respects reduced motion. Its fixed list viewport stays mounted, and the
composer inset changes once per toggle. Streaming does not change the panel's inputs.

The optional `queue-edit-v1` capability and desktop edit IPC provide the same host edit hold.
Held deliveries remain in public queue snapshots with an editing marker. The private edit
identity is not exposed. Only the matching editor can change the held message.
Desktop and mobile write the edit identity before requesting the hold. Each client enables
saving only after confirmation. A failed attachment-retention request keeps the desktop edit
identity and backup available for retry. The mailbox stores
the hold in the existing delivery JSON. The first held delivery blocks automatic queue dispatch;
steer and an update without that edit identity are rejected. Saving commits the replacement
message and releases the hold in one mailbox transaction. Cancel restores normal dispatch without
changing the message. Delete cancels the delivery, finishes its edit, and releases attachment
ownership in the same mailbox transaction. Released edit drafts survive restart until sent or
discarded, so a lost cancellation response cannot destroy a saved composer backup. Ordinary
unretained drafts still expire at host startup. A finished edit identity records the action that
finished it, so a repeat of that same action stays safe after a lost response, while a save that
follows a completed cancel is rejected instead of reporting success for text the host never took. Holds and locally saved edit drafts survive host restart and client navigation; they have
no timeout that could send a message while someone is still editing it. Older hosts retain queue
view, steer, delete and reorder, but mobile disables editing without the capability.

The mobile queue is a route, not a panel. Each chat publishes its live queue controller under its
own identity, and the sheet reads the identity it was opened with, so a chat that the native stack
keeps mounted cannot answer for another chat's open sheet. Queued files are listed as rows: an
image shows its own thumbnail, every other file shows the file icon, and the message options open
a file in the share sheet. The thumbnail reads the attachment through the query key the chat uses,
so a file already read in a message is not fetched again. The editor changes the text, removes the
files the message already has, and adds new ones.
