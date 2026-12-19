# Agents

## Local scripts API

`src/main/automation-server.ts` is a loopback HTTP listener through which a local script sends
messages, runs routines, and answers pending questions and approvals for an enabled agent. It also
reads delivery results, changes the agent's model and account, and starts a new chat. [docs/automation.md](../automation.md) has the routes and the
commands. The listener runs only while at least one agent has `allowAutomation`, and binds
`127.0.0.1` on a free port. It writes the URL and a new bearer token to `<userData>/automation/`
(folder `0700`, files `0600`) and deletes them when it stops. It refuses any request with an
`Origin` header or a foreign `Host` before it checks the token, so a web page cannot reach it. Each
agent accepts at most `automationRunsPerHour` messages and routine runs from scripts in one hour, so
a script that loops cannot spend the user's quota. The value is an account default
(`AGENT_DEFAULTS_PREFERENCE_FILE`, 30 when it is missing or invalid), set in Server Settings ›
Agents › Local scripts.

A script answers as a person who is not the owner (`respondToLocalAttention`): it cannot press a
privileged UI block action or accept an owner-only approval, so a frozen block with a privileged
answer always comes from the owner or an admin. A click in the desktop app or the Dynamic Island
answers as the owner and saves `HostService.conversationSender()` as `respondedBy`, the same as a
Team API click saves the member. Signed out, there is no sender to save. `history_read` and
`channel_history` give it to agents as `answeredBy` on the answered card message.

A run is a manual routine run with the payload after the instruction, so no Team API protocol, run
kind or sender changes. The payload is in the run row, and `resumePendingRuns` sends it again after a
crash. The flag is in `agent_json` and needs no migration; a profile without it is off. Only the user
changes it: the general Team API agent parser and the agent profile tools do not accept it, the
general remote IPC update refuses it, and duplication does not copy it. When the flag is
on, the developer instructions name the two file paths, never the token.

An owner or administrator can also change the flag through the existing `agent-host-settings-v1`
routes. Desktop, web and mobile clients use these routes. The general agent update route keeps
refusing it, and hosts without this capability keep the remote control hidden. Remote clients read
the flag from the host settings response because the released agent summary does not carry it.

Permission decision for #1720: the developer explicitly approved extending the existing Local
scripts grant to messages and question/approval responses, including agents that already have it
enabled. There is no new opt-in or capability. This is a specific exception to the routine-only
meaning first shipped in `agent-host-settings-v1`. Older clients can still change the same flag;
their older text can describe routines only. The wire payloads and owner/admin checks stay unchanged.

Messages use `AgentService.sendMessage` and its persisted retry keys. The attention registry gives
each pending object an opaque local handle. Responses match that handle and agent together; an
expired handle cannot answer a later provider request. Pending details are not trimmed to the UI
snapshot budget. The HTTP boundary redacts outgoing values. Browser takeovers and secret questions
are notices only and direct the person to OpenBot. Messages and routine runs share the rate limit.

## Scheduled routine changes

The agent scheduler reads the due list once per pass. It reads each routine again before it starts
that occurrence, because queueing an earlier run can yield. A paused or deleted routine, a replaced
trigger, or a moved due time leaves the old list without starting work. An edit that keeps the same
trigger and due time uses the current instruction and policies. The run row still commits before
the trigger advances or completes, so restart recovery keeps the same run and mailbox delivery.

## Quiet routine runs

A scheduled, script or webhook run of an agent routine can end without news, in two ways. No person
waits for the answer of such a run (`quietRoutineRun`). The run history stores what started a manual
run in `run_source` (`test`, `script` or `webhook`); a manual run from before migration 35 has none
and is read as a Test run. The agent calls the
`routine_no_update` tool, which the run prompt names, or the user asks in the routine task
for an answer of only `[[no-update]]`. An answer of only `[SILENT]`, the Hermes Agent cron token
that the Hermes import copies, is also the marker. Models often write a short sentence instead of an exact
token, so the tool is the main path. After the tool, an Antigravity or Hermes agent, also a custom agent
with the `hermes` command, is asked to answer only `[[no-update]]` outside a channel routine run: both
refuse an empty answer and make the model try again (#14939, #18813). There is no setting. The tool and the marker do not
depend on the language of the answer (`src/backend/agent/routine-quiet-runs.ts`). The tool call is
held in memory until the turn completes; the history import finds it again by the tool name, as
it finds the marker by its text. When a turn that ran only quiet routine runs completes and every
answer is the marker, or the agent called the tool and the turn gave no file, image or question, the
turn drops its markers, thinking and plan from the conversation. Each other text answer stays with the
item type `routine_quiet_answer`. A quiet answer does not count as unread, does not change the agent
preview, and only a Team API client with `routine-quiet-answers-v1` gets it; the desktop chat and the web
client show it under its run, which starts closed. `history_read` marks it `quiet`, so the agent does not
say that the user saw it.
The turn puts back the agent preview from
before the run (the run start shows the task there; memory only, so after a restart the task stays),
and its `turn-completed`
event has `quiet: true`, which stops the desktop notification and the completion sound. The run
marker and the run history stay. A marker inside a longer answer is a report and is shown. A Test run
is never quiet.

A teammate update ends quiet in the same way. It is a teammate's message with `expectsReply` false
that does not reply to a message of the agent (`quietTeammateDelivery`), so nobody waits for the
turn. A message with `expectsReply` false that replies to the agent's own answer is an update too,
not a result for the agent (`MailboxStore.followsUpOwnAnswer`, #16136). The prompt of an update
names `routine_no_update`, because a provider such as Claude Code makes the model write a visible
answer, and without the tool each update put filler in the user's chat (#6821). A turn of only quiet routine runs and teammate
updates settles as above, also on the empty-answer error path and in the history import. The desktop chat shows its quiet answers under the marker of the
last update or request of the turn, which starts closed (`teammateTurnAnswers`).

A teammate's answer to a request that a quiet routine run sent continues that run, so nobody waits
for its turn either (`answeredRequestId`, #8364). Such a turn ends quiet only after a call to
`routine_no_update`: without the call its answer is a result and shows. The answer to a Test run's
request always shows.

A teammate's request that does not reply to a message of the agent ends quiet in the same way after
the agent sent its result to that teammate with `send_message` (`quietTeammateTurnDelivery`, #7465).
The turn does not need `routine_no_update`, and the prompt does not name it: Claude often does not
load the tool, which waits behind its tool search. When only answered requests started the turn and
its answers are text alone, that text repeats the reply, so it becomes quiet answers as after the tool
call. A file, an image or a question keeps the whole turn in the chat. So the request prompt tells the
agent that the user does not see its written answer, and to ask the user with `ask_user`, whose
question card keeps the turn shown (#11012). The tool still accepts a
request: before the reply it answers that the agent must send the result first, but only when the
missing reply is all that keeps the turn from a quiet end. When the agent sends no reply, OpenBot
sends the turn's answer to the teammate as its result when the turn ends (`#relayAgentResult`). The
teammate then has the answer, so the turn ends quiet too (#8021). The turn completion makes this
decision with the same check as the relay (`#sendsResult`), and reads the answer before the quiet end
changes it to a quiet answer. The history import runs after the relay. It counts the agent's own reply
from the turn that ran the request (`MailboxStore.hasOwnReplyFrom`) or the stored idempotency key of
the relayed result (`MailboxStore.hasSentResultFor`), so both decide the same. The note for a failed
request and a reply from a later turn do not count. The import also reads the stored file and question
messages of the turn, because the provider history does not hold them. A reply to a message of the
agent can hold the result that the user asked for, so it is never quiet.

A quiet turn can start background work, such as a background command or subagent. When it ends while
no turn runs, Claude starts a turn of its own to answer it, and no delivery started that turn. The
Claude client keeps the turn that started each background task (`task_started`), and the turn that
answers it names those turns (`continues` on `turn/started`). A task that a subagent starts for itself
(`owned_by_subagent`) is not counted: its end does not wake the agent. A task that a subagent starts as
its own subagent (`parent_task_id`) counts for the turn that started that subagent. When each of them ended quiet, the
turn can end quiet in the same way: the no-update tool accepts the call, and its text answers become
quiet answers (#10847). Work that ends while that turn runs goes to it too
(`openbot/turn-continues`). Work of a person's request, or of an unknown turn, keeps the answer in
the chat. That answer is the first one after the request. Work that a turn of the provider's own
started can end quiet too, so a watcher that a person started and that wakes again does not post each
time; a result that the agent writes without the no-update call still shows (#11090). On the first
answer after a person's request, the tool returns `shown`, not a refusal: after a refusal, the model
did not call the tool on the later wakes. The CLI wakes the model with its own prompt, which does not
name the tool, so a Claude agent always loads the tool (not behind the tool search) and its developer
instructions say when a wake needs no answer. The model decides: in tests, Sonnet called the tool on
a wake with nothing new, and Haiku often wrote a status line instead. The client starts the CLI with
`CLAUDE_CODE_SILENT_TURN_REMINDER=0`: that CLI reminder tells the model, after some turns with no
text, to say what it is doing, so the model wrote a status line on wakes that had nothing new, and
each line notified the user (#14730). It also starts the CLI with
`CLAUDE_CODE_TODO_REMINDER_MODE=off`: after 10 turns with no task tool call, that CLI reminder told the
model to use its task tools, and the model sometimes copied the reminder into the chat (#19252). The lifecycle
keeps the newest quiet turns and the newest such turns in memory only, so after a restart such a turn
shows.

A completed turn that a teammate's message started (`origin: "agent"`: a request from another agent,
or its answer) is work between agents. Its answer shows in the chat and counts as unread, but the
desktop, the web client and the phone show no notification for it and play no completion sound
(`teammateTurnCompleted` in `packages/team-client/src/agent-notifications.ts`). A prompt, an
approval, a browser step and a failed turn still notify. So does the result of a task: its turn has
the same origin, because the agent sends the brief to itself, but it arrives as
`thread-turn-completed`. The clients decide this from the released
`origin` field, so it needs no capability and also applies with an older host. The host decides it
for the phone push.

One such turn notifies: the turn that answers a person. When a teammate's answer starts the turn,
and the answer leads back through the agent's own requests to a person's message in its chat
(`MailboxStore.userRequestOfReply`), the host sets `answersUser` on `turn-completed`. It sets it only
in the agent's main chat, only on a turn that is not quiet and does not continue, and only when the
agent waits for no other teammate (`MailboxStore.awaitsTeammate`). A coordinator
that delegates and ends its turn writes the final answer in such a turn. A lead that works for a
manager does not: its request chain starts at the manager's request, not at a person. The host sends
the mark to a joined client as `user-answer-turn-completed` when the client has
`user-answer-turn-v1`; the client reads it as `turn-completed` with `origin: "agent"` and
`answersUser`. An older client gets the plain event and stays quiet, as before. The notification
level still applies: "Needs me" shows no completed turn.

`quiet` reaches remote clients too, through the optional `quiet-turn-v1` capability
(`packages/contracts/src/team-protocol/quiet-turn-v1.ts`). The host sends a client with the
capability a `quiet-turn-completed` event in place of `turn-completed`. The client transport changes
it back to `turn-completed` with `quiet: true` (`optional-events.ts`). The browser client, the phone,
and a desktop connected to a remote server then show no notification, play no completion sound, and
the Dynamic Island shows no new reply. A client without the capability gets the released
`turn-completed` event and shows the run as finished, as before. A malformed
`quiet-turn-completed` event is an error.

## Failed routine runs

A run's status comes from its queue delivery (`routineStatusForDelivery`), so a completed turn is a
`succeeded` run, also when the task inside it failed. Every run prompt names the
`routine_report_failure` tool, the Test run and a flow handoff too. The agent calls it with a short
`reason` when the task could not be done. The reason is held in memory until the turn completes.
When the turn completes, each routine delivery of the turn ends `completed` with the reason in its
`error` column (redacted as other errors). The agent did answer, so the answer, the chat digest and
the notification are as before. `routineStatusForDelivery` maps a completed delivery with an error to
a `failed` run with that error, so the run goes from `running` to `failed` in one step, and every
later reconcile keeps it failed. No column was added. A failed run is never quiet, also after a call
to `routine_no_update`: that call then answers `shown`, and the history import keeps the answers. A provider error or an interrupt still wins: the delivery then ends `failed`
or `interrupted` with its own error. The run history shows the error of a failed run. A result
destination gets the answer of a failed run whose delivery completed; a provider failure has no
answer and sends nothing. Outside a routine run the tool returns the same error as
`routine_no_update`.

The scheduler counts consecutive provider failures for each active agent routine. A scheduled
delivery must have a turn ID and end with `failed`. A missed run does not count. A successful run,
a task failure reported by the agent, an interruption, a test run or a change to the routine starts
a new count. The last run event holds `providerFailures` so a restart keeps the count. Older events
without this field count as zero. The third failure adds one `turn-failure-notice` to the chat with
the routine card in the same database transaction. A routine that runs in the main chat gets the
same notice there. A retry of the same turn does not add another warning. If the user deleted
the source thread, OpenBot keeps the warning in the existing routine thread without a new card.
The notice includes the routine name after redaction. It does not go to the result destination.
The trigger, next run time and active state stay the same.

When the only answer is the marker, a routine run, including a Test run, keeps the marker out of
the conversation and its preview. The provider history import
(`src/backend/provider-history-import.ts`) decides from the staged items alone: in a turn that a
routine delivery started, it skips each answer that is only the marker, and when every answer is
the marker it skips the turn's thinking too, so a later import does not bring a quiet turn back.

## Routine check scripts

A scheduled run of an agent routine can start with a check script, as Hermes cron jobs do
(`cron/scheduler_prompt.py`). A routine that usually finds nothing new still pays for a full turn with
the whole prompt prefix. The routine's
`checkScript` (migration 75, column `check_script` of `projection_agent_routines`; channel routines do
not have it) is a file name with no folder part (`isRoutineCheckScriptName`). It is never a command
line. `runRoutineCheckScript` (`src/backend/agent/routine-check-script.ts`) resolves it in the agent's
`scripts` folder, follows symbolic links, and refuses a file outside that folder. It runs the file with
`execFile` and no shell, in the workspace, with a 60 second limit, 64 KB of output, and a small
environment: `PATH`, `HOME`, `LANG` and a few others, the standard Windows system, user and folder
variables (`SystemRoot`, `SystemDrive`, `ProgramData`, `HOMEPATH` and others, which Windows tools such
as `ssh.exe` need), with `OPENBOT_AGENT_ID`, `OPENBOT_ROUTINE_ID` and `OPENBOT_ROUTINE_SCHEDULED_FOR`. A workspace-only agent's script runs in the same macOS sandbox as its
provider (`confineSpawnTarget`), so the script has the agent's access, not the host's. When the last
non-empty output line is the JSON object `{"wakeAgent": false}`, `RoutineScheduler` marks the run
`succeeded` with no delivery, no model turn and no chat message. Any other output, an exit code other
than 0, a time-out, a missing file, or an agent that cannot be confined wakes the agent as before.
Manual, Test, script and webhook runs never run the check script. OpenBot does not put the script output
in the prompt. The due pass does not wait for a script: `RoutineScheduler` gives the run to the
`forkRun` hook, which `AgentService` forks into its scope, so a slow script does not delay other
routines, and stop interrupts the script. While the script runs, the routine counts as live, so the next
occurrence does not overlap it. A run that stop interrupts stays queued and runs again at the next start. When the script ends, a run that a person stopped stays cancelled, and a run whose agent is gone or is being deleted ends as cancelled with no delivery.

Only the agent sets the script, with the `checkScript` argument of `create_routine` and
`update_routine` (null or an empty value removes it). The tools refuse a script on another agent's
routine, because the script runs with the access of the routine's agent. The routine settings IPC accepts only the removal,
so a person cannot make the host run a file from the desktop or a joined client. Owners and admins see
the script in the routine editor and can remove it; other members do not ask for the list, on this computer and on a joined host with the
optional `routine-check-scripts-v1` capability (`packages/contracts/src/team-protocol/routine-check-scripts-v1.ts`,
host route `routeRoutineCheckScripts` in `src/main/team-api/route-routine-check-scripts.ts`). The
released routine routes and the once routes do not carry the field, so the remote adapters merge the
scripts from the capability's list route and send a removal to its remove route. Instance transfer
keeps the script name.

## Routine end times

A temporary routine, such as a follow-up that waits for a reply or an event, has an end time (#34476).
Migration 87 adds `ends_at`, `ended_at` and `end_reason` to `projection_agent_routines`; channel routines
do not have them. The routine record shows `endsAt` and, while the routine is paused, `ended` with the
time and the reason: `done` or `cutoff`.

- The routine ends at the first of two events: the agent calls `complete_routine` in a routine run
  when the reply or event comes, or the scheduler reaches `endsAt`. `RoutineStore.endRoutine` writes
  the end only where `ended_at IS NULL`, so a duplicate call, a late run or a restart does not end the
  routine again. An ended routine starts no run, and a webhook event for it is ignored.
- At `endsAt` the scheduler (`RoutineScheduler.#endDueRoutines`) pauses the routine and, in the same
  transaction, adds one fixed message to the main chat (`routine.end.cutoffNotice`, event type
  `routine.end-notice`) with no model turn. The message reaches the user also when the agent is at its
  usage limit or has no model. A paused routine also ends at its end time, but gets no message. When
  the message cannot be added, the routine ends with no message, so the scheduler does not try again.
- When a routine ends, its runs that wait in the queue are cancelled, so no model turn starts after
  the end. A run that has started can finish.
- A `once` routine has no end time: a save with a `once` schedule removes it. A copy of a routine keeps
  the end time only while it is in the future, and a copy of an ended routine is paused.
- Only the local routine IPC accepts `endsAt` in a create or an update. The released Team API routine
  routes and the automation server ignore it; joined servers use `/v1/routine-end-times`.
- Only a person can move the end time later, remove it, or resume an ended routine: the routine tools
  refuse these changes when no person asked for them (`refuseEndTimeExtension`). The routine settings
  can do all three. Resuming needs an end time in the future or no end time.
- To skip a run with nothing new, the agent gives the routine a check script (see
  [Routine check scripts](#routine-check-scripts)). The check runs before the model and costs no turn.

On a joined host the routine settings use the optional `routine-end-times-v1` capability
(`packages/contracts/src/team-protocol/routine-end-times-v1.ts`, host route `routeRoutineEndTimes` in
`src/main/team-api/route-routine-end-times.ts`). An older host ignores `endsAt` on the released create
and update routes, so the clients send it only to the set route of the capability, and merge the list
route into their routine lists. A member reads the end times of a visible agent; a change needs manage
access. A client of an older host does not show the field. Instance transfer keeps a future end time and
imports a routine whose end time has passed as paused, with no end time.

## Personal follow-ups

A follow-up belongs to a person. The list includes all connected servers that support
`follow-ups-v1`. Each host keeps its own records under the local member ID. The client joins
the lists in memory, using the server ID and item ID together. It ranks up to three items for
Today. For one hour, the host keeps the items from the latest private alert in Today.
Pinned items have priority for the remaining places. An imminent deadline takes priority over a missed deadline.
For new tasks without a date, replies, blockers, and promises come before suggestions for a goal.
For undated work of equal priority, the first item from each server comes before a second item
from the same server.

If Today is empty, the client can show the next deadline on an active server. It skips snoozed
items and servers that are offline, excluded, or failed to load. This preview does not add a badge
or send an alert. The client shows All open if it has more items or pull requests to show.
History shows completed and dismissed items. The client sends each change to the original
host. Opening the source selects that host and locates the message.

One switch controls Proactivity for this user on all supported servers.
Open Settings > Proactivity on desktop, web or mobile. On desktop and web, the Topics
tab opens first. It shows the four topic switches with examples. The main switch stays
above the tabs. Deadlines, Replies and Next steps are on by default. Ideas is off by
default. An idea appears only in the list.
The main switch pauses or resumes the selected topics. Turning off the last topic pauses
Proactivity and keeps that topic for the next resume. Selecting a topic while paused starts
only that topic. The agent identifies open plans and follows changes in chat. If you send
the requested work while Replies is off, the agent can close the old deadline without
starting a follow-up for the reply. The host chooses delivery times within the saved alert
window. New users get 09:00 to 19:00 in their device time zone. Switching on preserves
prior exclusions, source permissions and limits.
The agent sends check-ins in chat. The list stays closed until you select Follow-ups
or open a private alert.
The list shows one priority per topic. The client uses the order
in Today first, then the order in All open.
It skips snoozed reminders and excluded servers. All open keeps these reminders available.
Select a reminder to see its source and available actions. Select More to edit, pin or
stop following the reminder. A draft opens only on request.
An alert opens Today for the server that sent it. If that server is unavailable,
the user can select All your servers to see other servers.

Open Servers below the topic switches on desktop and web to select which servers can check in. Each supported
server starts selected. The count shows the selected, available servers out of all servers.
The list explains why you cannot select a server. The client sends no request to a server
that does not support follow-ups. You can change the selection while Proactivity is paused. You can
search by name if you have more than six servers. An offline server must reconnect before
you can change its selection. Turning a server off stops checks and alerts for your account
on that server. You stay connected and keep your sources and saved follow-ups.

On desktop and web, select Follow-ups to see saved items. In Alerts, set one time window
for all servers. Turn off Notify me to pause alerts and keep the saved hours and message choices.
Sources shows what each server can check and the last check, current work or a problem.
Select Edit to change permissions or delete your data on that server. The host masks the
mailbox names. The client numbers identical labels from older hosts in order of mailbox ID.
Sources also shows the next check when one is scheduled. A chat card for `proactivity.enabled`
opens these settings on desktop, web and mobile. The agent can find the setting by its
translated title or the name of the Follow-ups tab.

A new account needs no setup. A current client sends the device time zone at the first
connection. It keeps the saved time zone after the first settings change. Until then, a device
in a different time zone can change the saved zone only once in 12 hours, so two devices do not
switch it at each connection. A joined server
starts automatic checks for a member after the first status request from a supported client.
A direct, completed chat usually queues that person's new messages for review after one minute.
A welcome message, a routine, a channel message and an agent reply do not start a review.
The host skips short acknowledgements and empty sources. With no custom priorities, it can
skip an unrelated question before a standard review. Different project references keep
unrelated plans out of the review. If a chat review fails, later messages in the same
chat wait for the retry. Other chats can still proceed. A review uses short IDs that refer
only to the open items in that request. The host ignores an ID that it did not send.
The host checks the sender, chat access and source text again. It removes references to missing
or inaccessible messages. A change of model provider or provider account cancels pending reviews
for that agent. Open items from the old provider stay out of new prompts. When a local server
becomes a shared server, a matching account ID lets the member keep their local work.

A review considers the messages in time order. It can add a reminder, change its deadline,
record a new step or close it. A cancellation dismisses the item. A report of completion marks
it done. A handoff keeps the same ID and removes the draft and the old deadline. A new deadline
needs evidence in the new message. For example, “Maya needs to approve it” has no deadline.
When several tasks are open, a short phrase in the message must identify one of them.
If the model starts a correction just after a name and a colon, the host can include
that label in the source quote. The quote must occur once, stay within the length
limit and identify only one plan.
If the same message gives a handoff and reports completion, the handoff takes priority.
Completion takes priority over an ordinary update. For a new plan and a quick correction,
the host can restore the first time only from an earlier message. When the model omits the
earlier plan, the messages must repeat the same action and each must give one clear time.

The host checks the original item and its version before it saves the change. It protects
manual edits, pins and snoozes. If another message arrives during a review, the host can
review the messages together before it shows the result.

The host keeps one previous version with its alert state. Why shows the two source quotes.
Undo change checks the current version and restores the previous one. Reopen in History
restores the task that was open before the user reported completion or cancellation.
The host records the message time that it processed, so an old message cannot repeat the change.

If the same person has a related pending review or an open request for a reply in this chat, the
agent can get a short instruction in a main chat turn. It asks the agent to check the chat
for a condition that affects the requested action. The agent should ask once if the answer
is still necessary.

When the user replies to the source message or refers to one open plan, the agent can
help with the next step in its normal reply. The host checks the original chat, sender,
agent, provider and access. It matches a name or shared words against the automatic title
and source text on that server. It can also check the previous version after a correction.
The host skips ideas, manual edits, snoozed items, items that already sent an alert and
items with a later message that still needs review. The instruction contains no reminder
text or data from other chats. It adds no model call and gives no permission to act.

The agent can start a check-in in its main chat when only the recipient can see that chat.
Only the signed-in user on the host or the owner of a password-protected server can qualify.
The host user can see all main chats. Joined members and people who share a chat therefore
get a private alert with no reminder text. The host also uses a private alert if the agent's
provider or account has changed since it reviewed the plan.

The host groups reminders by agent. If all the reminders in a group came from that agent's
main chat, the host starts a turn there. The mailbox message has `reminder: true` and the
`agent_welcome` item type. The chat, queue lists, search, history and Team API hide it.
It does not count as a message from a person. The queue holds a reference to the member,
chat, alert day and reminder versions. It holds no plan text or drafts. The host builds
the note when it sends the request to the model. The note includes the redacted titles,
reasons, due times, minutes left and drafts as JSON data.

The instructions ask the agent to lead with one useful detail and skip the recap.
The agent introduces a draft with a short line to the user and names the recipient if
known. Only the draft goes in the blockquote. If the chat already has the draft, the agent
can give a short time cue instead. The agent can use a read-only tool to check a fact.
It should ask a question only if the answer changes the next step. It can use the question
tool to offer a choice.
The instructions require permission before the agent sends, posts, schedules, buys, deletes
or contacts anyone. The turn uses the agent's usual tool permissions.

The host checks the plan, access, provider, account, chat and time before it queues the
turn and again before each provider request to start the turn. This also applies after a
restart. A queued reminder without a reference cannot start. A completed, snoozed or
expired plan gets no message or alert. If the chat becomes shared, the host can send
a private alert for a plan that is still due.

A successful check-in uses the usual reply notification. The agent's thread history keeps
the context. If the provider cannot start a turn or the turn fails before it gives an
answer, the host can send one private alert that opens Proactivity. The host records the
alert for each reminder version to prevent duplicates. It suppresses the extra failure notification.
A user stop does not trigger a private alert.
A check-in by itself cannot start a plan continuation or a request for reply suggestions.

A group with an email or GitHub item asks the background model with no tools for one short
message in the person's language.
The prompt has the redacted title, reason, due time and whether a draft is ready, not the source
text or the draft. The host masks the answer, refuses an empty answer, a long answer or a link,
and adds it to the main chat as an assistant message with a `proactive-` turn ID. It does not
start a turn, so routines, channels and chat apps do not see it. The host computer and the person's
phones show it as a normal reply that opens the chat. If the agent has a running or queued turn,
the host waits one minute and tries again until the deadline window ends. If the model is not
available or the answer is refused, the host sends the private alert instead. The host
keeps the last 20 posts per person.
For up to two days, a related message in that private chat can give the agent the latest
post and its open, unchanged reminders with redacted drafts. A short acceptance must
follow that post directly. An explicit reply can refer
to a specific post. The host checks the provider, account and sole viewer again first.
It omits a combined post if any item changed, closed, disappeared, or belongs to a paused topic.
The data gives no permission to act.

For a possible plan or change in the main chat, the agent can get a short instruction about
Proactivity. When the user shares or changes a plan, the agent should reply in one short line.
It can mention a check-in for a new plan if the message fits in the source quote and
gives one clear time in the next seven calendar days, including today. The agent must be
able to start reminder turns. Alerts and the commitment topic must be on. The person must
be the only viewer. The deadline must be at least one hour
away and fall between one hour after the start hour and the end hour. The agent avoids
a promise if the next retry is too late or a spending limit blocks the review.
The host can still review a message with several times. A promise to check in before
a future event does not start another turn immediately.

The host waits for a free model slot and gives foreground work priority. An explicit review
can include up to 12 of the person's last messages from the last week. That number applies to
one request. All agents can review new work throughout the day. A pause keeps existing items.
Deletion also stops the server from starting more reviews for that person.

The host sets the delay for each member, agent, provider account and source separately.
It groups ordinary chat messages for one minute, or 15 minutes for the primary agent.
After two reviews with no useful change it waits 15 minutes. After three it waits one
hour. A useful change restores the normal delay. The host also reduces the count by
one for every two hours without a review. A deadline, correction or reply about an open
task can bring a chat review forward. The host shortens the wait for a pending reminder.
A new message cannot postpone a review that is already due. Each mailbox has its own delay. An active
reply check can verify new mail immediately. Check now skips the wait for more messages.
It keeps provider retry times and spending limits in effect. If the owner sets a shared
budget for a provider account, each agent on that account reserves the estimated cost before
it sends a review. Standard reviews use the shared budget only. The primary agent also
checks the member's budget. The host records costs for all reviews, including reviews
before the owner sets a budget that day. It waits for the review to finish before it
uses the cost report. At startup and on a retry it checks for saved charges from other
members of the same provider account. A change to the shared budget wakes affected reviews.

The server keeps the full number of standard reviews locally. The released
`follow-ups-v1` response can report only the first 12 in `reviewsToday`. This field never
controls scheduling. Older clients can still show a fixed limit of 12 for an updated
server. Updated clients omit the counter. They use the old `budget` reason only for
the daily limit on an older server. Updated servers send spending issues through
`proactive-assistance-v1`, including for members with no primary agent. At startup
an updated server resumes work that the old daily limit held until midnight.

The personal switch, topic codes, alert hours and time zone use the account profile.
`PUT /v1/me/follow-ups` accepts only the current revision. A stale write returns 409. The
existing profile event tells devices to read the profile. A missing event does not remove a
preference. The next profile read restores the saved version from D1. A client presents that
version to each host on connection and when the profile changes. A disconnected host applies the
latest version after it reconnects to a current client. An earlier version cannot reverse a later
one. A disconnected server can continue to use its last settings until a client reconnects.
A host cannot set another host's preferences. A user who signs out has a separate local identity.
A server exclusion stays in effect after a personal pause and resume. The account service keeps
only the control values described in [Session truth](session-truth.md#data-the-object-owns).
The Servers list uses `POST /v1/follow-ups/server` on each connected host with the
`follow-ups-v1` capability. A read sends a null change. A write sends the selection and
the revision from the last read. A stale revision returns 409. The host identifies the member
from the session. The response has no message content, agent list or source settings.
A signed-out desktop also reads its local preferences through this operation.

The host keeps priorities, agent selection, mailbox and GitHub choices in `proactive_follow_ups`
(migration 82). The routine timer waits for the earliest check or expiry. It reads only the due
members. The review uses the background model with no tools. The host checks a proposed item
against an exact source quote and checks that the settings and source are still current.
A date needs matching date words or numbers in that quote. A time needs a matching clock time.
An edit sends the item's `updatedAt` value. The host refuses the edit when the item changed
after that value, and each change moves `updatedAt` forward. An undated chat item can return to
Today once after a week. A snoozed item returns for 24 hours when its snooze ends. The original
deadline stays in place. Changing the deadline ends this 24-hour return for an item that the
user opened again or stopped snoozing. A pin keeps the item in Today. The host refreshes the
date labels at local midnight without adding an alert.

Turning a topic off hides its saved items and keeps them out of alerts and review prompts.
The usual expiry dates still apply. The host checks topic selection again before delivery.
Pausing Replies also stops mailbox reviews and GitHub checks. It discards pending mail reviews
and keeps the source selection. Turning Replies on again resumes only sources that the user
previously enabled and can still access. Removing a source deletes its items.

When a person hides an agent or loses chat access to it, the host moves that agent's items,
watches, pending reviews and selection into a parked part of the same record. The person does not
see them and the host does not review them. They come back when the agent is visible and
accessible again. A parked item still expires on its own date. Deletion of the agent removes its
parked data. When the last selected agent becomes inaccessible, checks stop and resume with the
earlier switch values when access returns, unless the person changed the settings in the meantime.
The Team API shows a member only the agents that the member can chat with. A settings change from
a client keeps the agents that the client does not show, and refuses to add one.

Only a person with server administration access can add mail or GitHub. Each connector is off
by default. Mail cannot close a chat item. A matching reply in Sent closes a mail item.
A closed pull request or a successful set of checks clears a failure. The host checks up to
five linked pull requests each hour for seven days. It does not send the check results to a
model. Each failure needs a current check of that same pull request before an alert.
A timed mail alert waits for a successful check of the mailbox. When a person stops a pull
request check, the host keeps it with its items for seven days, up to five.
Watch again restores them and checks the pull request at once, if the person can still chat with
the agent and has fewer than five checks. While GitHub or the "waiting" topic is off, the host
shows no stopped checks and refuses Watch again. A change of mailbox removes its references and pending
reviews.

When Replies is on, a chat review can identify a wait for a reply or approval from one
person. The agent must have a selected mailbox. The host checks the quoted name, subject
and deadline against the original message. It holds a private draft until the deadline.
For “before Friday” the wait ends at the start of Friday in the saved time zone. For
“by Friday” it ends at the end of Friday. A stated time takes priority.

New mail starts a local check. The host checks the sender against the single recipient
of the original message in Sent. It checks both subjects, the recipient name, the dates
and the original message ID. Only one plan can match. For an approval, the new text must
also clearly confirm approval. The host checks the message again before it records the
result. An unverified reply cannot confirm a plan. At the deadline the host can offer a
private draft. Both outcomes stop the check without a model call. The chat item stays
open for the user. A late reply cannot change the result. Alert hours, snooze and the
primary agent's message switch still apply. After one day the host sends no late alert.
Dismiss or remove the mailbox to stop a pending check.

If the mailbox is unavailable after a standard review, the host keeps the redacted
result for up to two days from receipt. It checks the source, provider and settings
before it reuses the result. A changed message invalidates the result.

Status requests carry personal preferences or null. A status response has a single ready flag.
The host sends a change event only to the same member's supported connections. The event has a
ready flag and an alert flag. A standard alert needs a deadline with a time, a current failed check
or the result of a reply check. The host selects up to three eligible reminders in order
of urgency. Today does not limit delivery. There is no daily limit on alerts.
The host uses the time of the last contact and recent unanswered reminders to space alerts.
It reduces the delay as the deadline or the end of alert hours approaches. The default hours are
09:00 to 19:00. The usual alert time is four hours before the deadline. For a plan in chat,
the host also waits until two hours after the message or one hour before the deadline,
whichever comes first. For a short plan, the minimum wait is ten minutes or half the time
left when the person sent the message, whichever is shorter. The host waits for active
and queued chats with the same agent and for review of later messages. It stops at the deadline.
An early deadline can use the last alert hour of the previous day. The usual workflow
notification rules apply. See [Privacy](../../PRIVACY.md#data-stored-on-the-openbot-computer)
for data sent to providers and retention periods.

### Primary agent

On desktop and web, open Primary agent below the topic switches to select one agent per server.
The picker shows the background model next to each agent name. A change to the model or provider
account stops new reviews until the user confirms the choice. The main Proactivity switch, server
selections, allowed agents, topics, alert hours and source permissions still apply.
The selection grants no new access.

When you select a new agent, suggestions stay in Follow-ups. Turn on Send me suggestions
to allow the agent to contact you. A change to this switch takes effect immediately on a
saved agent. If you are editing the agent or its budget, Save applies the changes together.
Each server keeps its own choice. Timing is automatic. A change to this switch preserves
any frequency saved on another client.

Open Budget next to the agent to change a daily budget or keep part of your plan
for other tasks. Enter an amount in US dollars or clear the field for no limit. Select Details
to see the exact costs, reserved amounts and reset time.

Check-in routines are independent. People who can manage the agent can see active routines
that match the check-in instruction or schedule, and can pause them in Routines.

Migration 86 adds `proactive_assistance` for member state and `proactive_assistance_accounts`
for shared provider costs and limits. Both stay on the host. The released follow-up queue and
routine timer serve all clients. Each signal goes to one reviewer. Standard checks and primary
agent checks keep separate counts. Neither has a daily request limit.

1. The host groups changes for a minute. It can wait 15 minutes for less urgent chat messages,
   or an hour after three reviews without a useful result. It checks recent references locally
   every four hours while there is work. An idle timer never starts a model.
2. The host can match a meeting to an arrival on the same local day. It checks the place,
   time and person. An example, a question or a tentative plan does not confirm a meeting.
   A time change can create a conflict or remove one. A new delay after a recovery can
   trigger a review. A restatement keeps the draft, its sources and its snooze time.
   One message can contain both plans. Each keeps its own time and refers to the same
   message. A draft links to that message once. If a change affects only one plan, the
   other stays available. A short time change with a name must identify one meeting.
   If one arrival is too late for several meetings, the host selects the earliest meeting.
   The host can also match a pending chat plan to new mail in the mailbox assigned to
   the primary agent. An approval needs a unique reference and a matching address. A name
   alone is insufficient. The host checks the thread and Sent again before delivery.
   If the confirmation fails, the host keeps the redacted review with the pending mail
   for up to two days. A retry checks the source, settings and linked plan before it can
   reuse the result. It does not call the model again. Mail cannot close a chat reminder.
3. The host selects up to three related plans and sends the model redacted evidence without
   tools. The first review uses no extra reasoning when the model offers that option.
   For a schedule conflict alone, the host sends the two statements, their local times
   and the delay in minutes. The model can return a message and a draft or decline to
   suggest anything. The host attaches the original quotes and checks them again.
   The host detects the language of the latest plan locally. It asks for both fields in
   that language and script. It checks each field separately. In all app languages,
   it can replace a field in the wrong language with a translation that uses the
   verified times. This needs no extra call. Unclear wording stays unchanged.
   In other languages, two explicit times on the same day and a shared place can
   trigger one review. The model must confirm that the earlier plan is the user's
   meeting and the later plan is their arrival. The host keeps a correct reply and
   drops a clear mismatch when it has no translation. It records the roles of the
   confirmed times so a time change can clear a draft without another review.
   A focused investigation uses the usual background setting. For an approval, the model
   can request one additional excerpt of the linked chat message. A request to send, book
   or pay is outside this review. The host does not retry an invalid response.
   A later correction can invalidate the result.
4. After the provider starts a private thread and before it receives the prompt, the host
   claims the work and reserves its estimated cost in one
   SQLite transaction. A member can set a daily budget and a plan reserve. An owner can set
   a shared daily budget for the provider account. The host stores both budgets in whole
   US cents. A limit requires a known price and complete prior usage. With no limit,
   unknown pricing needs explicit consent.
   Session IDs link the requests to saved usage deltas. A late report can settle a pending
   charge once. Daily cost periods use UTC. A clock change cannot move a period backward.
   A plan reserve needs a provider reading from the last ten minutes. A poll that returns
   a cached result does not change the reading time.
5. The host saves up to 20 suggestions. A conflict expires at the earlier event. Other
   suggestions expire after two days. The user can see evidence and edit or copy a draft.
   Useful records a rating and leaves the draft unsent. The host gives a type more
   priority within its group when its latest rating is Useful. A conflict in the next 24
   hours has priority over other suggestions. Later defers a suggestion for up to two hours.
   Stop suppresses that type until the user resets it. The user can reset the ratings after
   one response. The host keeps ratings for 14 days.

When a user enables messages, the host schedules each suggestion separately. There is no
daily message count to reach or fixed interval between messages. The host uses only local
data to set the time. The first suggestion can arrive as soon as the alert hours allow.

- The host uses the time of the last suggestion or timed reminder as its reference.
  The base wait for an optional next step is 30 minutes. The host still honors saved
  Quiet and Active settings with base waits of 60 and 15 minutes, respectively.
  A verified approval or conflict starts with half the wait of an optional next step.
- A Useful rating shortens the base wait for similar work. Each unanswered suggestion adds
  a separate wait. Its weight halves every four hours. Earlier Useful ratings do not
  shorten this extra wait. A reply removes the extra wait for that suggestion without a
  new model call. A dismissal slows that type. A clear “No thanks” to one
  suggestion has the same effect and keeps the private draft. With more than one
  unanswered suggestion in chat, the user must reply to the specific message.
  A review that finishes later keeps the user's reply. Repeated dismissals increase
  the delay. A Useful rating for that type clears the delay. Earlier ratings in a series
  have half the weight for each day of age.
- A conflict can shorten the wait to leave time to act before the first event or the
  last available alert hour. The host still respects Later, Stop, active chats, alert
  hours and the user's alert switches. A timed reminder takes priority. The host chooses
  one ready suggestion and calculates the next time after delivery.

Delivery reuses the saved result and the private chat or alert path. A stable message ID
prevents another post after a restart. Reply context is limited to one current offer.
The primary agent never needs an extra model call to deliver a message.

A private alert contains no suggestion text. With the main window or browser tab in focus,
the app shows a short notice. Open takes the user to the private list on the correct server.
Other tabs stay silent. Background alerts still use the system notification. Both paths use
the same server mute and notification rules. The desktop notice event carries only the server ID.
On desktop and web, opening Follow-ups clears the private notice. Opening Primary agent
or Sources leaves it visible. Select More on a suggestion to snooze it or give feedback.
The phone shows the private list on the Primary agent screen and in Proactivity data.
Edits to a draft stay in the open form. They do not change the stored suggestion.

When the remaining allowance is unknown, a positive reserve pauses model requests. The form
warns before saving. A zero reserve permits checks when the provider gives no information.
A known zero allowance still pauses checks.

Desktop, web and mobile use the optional `proactive-assistance-v1` capability.
`POST /v1/proactive-assistance/list` takes an empty object. Changes go to
`POST /v1/proactive-assistance/change` with the last revision. Offer actions also require
the offer version. The host checks access and uses the member from the session.
Clients refresh on the existing member-only event. No private text goes into that event.
An older client can still pause checks and remove sources. An older host has no primary agent controls.

Run `bun scripts/proactive-assistance-e2e.ts` for the host cases. The script uses a test clock,
a temporary database and a recording model. It writes the results to
`.openbot-build/proactive-assistance/report.json`. To check the shared controls, start this
worktree's Storybook. Run `bun scripts/proactive-assistance-ui-e2e.ts --storybook=<url>`
with its local URL. The screenshots and `ui.json` go to the same directory.

## Routine sessions

An agent routine has one background thread. Each run has one message in the conversation that
started it. That conversation can be the main chat or an ordinary side thread. The user
can continue the conversation while a run works or waits for input. A test that the user requests
in chat returns to that conversation. Later scheduled runs keep their original destination.
A test from settings stays in the current view. An agent routine that continues a specific wait in a side thread still uses
that thread. Channel routines have a separate delivery path.

The host marks a new routine thread as hidden in its creation receipt. Older threads keep
their visibility. The host records the first chat visit for each member and thread. A preview,
a read receipt or a new run does not count as a visit. Closing the tab keeps the thread in
that member's list. Other members have their own lists. When a local user joins the server,
the host copies their visits with their read positions.

The host archives the routine thread when the last run ends if no member has opened it.
This also applies when the run fails, stops or returns no update. The host waits for active
turns, background work, queued messages and open requests to end. This includes requests to other agents.
A delayed answer follows the report setting and destination of its original run. This also applies
when the agent makes a second request after it receives a reply.
On restart, the host checks for unfinished work before it archives an unopened thread. If the
provider confirms that a run finished, the host imports the answer and returns a missing report
without running the task again.
User messages and user titles also keep
the thread open. The rule applies only to the routine thread. It does not close the source
conversation or a thread where the routine continues a wait.

Each routine uses the browser profile and tools of its agent. Browser tabs keep the ID
of the thread that opened them. A run can use its own tab again. The browser marks a tab
as busy for other chats while a turn that used it is active, even between tool calls.
The two-minute indication of recent use also applies. Stopping a run releases its turn
without clearing other turns on the same tab.

A card can show the history of an archived thread. A preview leaves the thread archived.
Opening the thread restores it if the member has chat access. A member with view access
can read it without restoring it. A visit by any member keeps the thread open after later
runs. If the thread is older than the first page of results, the client loads older pages
when the member selects the card. Opening an older card selects the request for that run
in the shared routine thread.

The saved `runIn` value controls report delivery. The default `chat` returns the report to the
source conversation. With `thread`, the report stays in the routine thread. Select the run to
open that thread. Both settings use the same background thread. Changing the setting affects
later runs. Migration 57 and the released wire values stay unchanged. Older hosts still use the
setting to select the execution thread. A client without `routine-cards-v1` gets the execution
location. If it selects `chat`, the host records that choice in the routine event and runs the
routine in the main chat. A later change to the report setting from a current client restores
background execution.

The desktop and web client show a single run in one row. Adjacent runs use the same list as
subagents. A new day, an unread divider or a different message starts a new list. Each run
keeps its message ID for quotes and navigation.

When an active run or list scrolls out of view, one bar below the header covers all active
lists in that conversation. A list stays active while a run is queued, running or waiting for
input. Finished rows in that list count toward its progress. The main chat and each open
thread have separate bars and scroll positions. Subagents keep their own bar.
With `routine-cards-v1`, the thread list also carries the active run IDs, names, times,
states and source thread IDs. This lets the client restore the bar when the chat opens
on a page after the original card. The bar uses the card when its page is in memory.

Select the bar to return to a single run or open a list of runs. The list shows requests
first. Select a row to open its routine thread. The row menu can show the run in chat, open
its settings or stop that run. Stop uses the run ID, so it cannot stop another run.

The routine settings use `routine-run-place-v1` on a joined host. The released routine routes,
`events-v1` and `routine-recovery-v1` omit `runIn`. The desktop and web adapters read it from
the run place list and send changes to the set route. A member can read the setting for a
visible agent. Changes require manage access. A save without the field keeps the saved value.
The create and update tools for schedule and webhook routines also accept `runIn`.

A scheduled run may pause its own routine when its task says to stop (#8963). The tool router then
records a `routine.paused-by-run` event with the run's `scheduledFor` and makes it the routine's
`last_event_sequence` (`RoutineStore.markPausedByRun`). The routine lists read that event back as
`pausedByRun` while the routine stays paused and nothing changes it, so no migration is necessary. The
Routines list and the routine chat card show "Paused by its 8:00 AM run" (#10048). A run
that pauses its routine and then reports a failure turns it on again, and that change clears the reason.
A joined host serves the reasons on the optional `routine-pause-reasons-v1` capability
(`packages/contracts/src/team-protocol/routine-pause-reasons-v1.ts`, host route `routeRoutinePauseReasons`
in `src/main/team-api/route-routine-pause-reasons.ts`), which the remote adapters merge into their lists
as they merge the run places. A client of an older host shows only "Paused".

`AgentTasks.routineThread` creates a thread on the first run. The unique index from migration
54 keeps one thread per routine and agent, including archived threads. A later run opens the
same thread and updates its title unless a user renamed it. Deleting a routine archives its
thread. Each agent can have 50 ordinary threads and one separate thread for each of its
64 routines. A full list of ordinary threads does not block a run. The host can archive
other idle routine threads only if no member has opened them and they have no user
messages, user titles or open requests. If all routine slots are in use, the run fails.
It never uses the main chat as a spare slot. Clients with `routine-cards-v1` can read both
sets in one list. Earlier clients get up to 50 entries, with room for all ordinary threads.
Routine turns count against the task limit of the agent.
Provider limits on concurrent turns still apply.

`RoutineScheduler` adds the delivery to the mailbox with the task ID of the routine thread.
`listQueue` omits side threads. `MailboxStore.taskRoutineDeliveries` supplies these deliveries
to `MailboxSync.emitQueue` and to the skip policy for a spent plan. Routine flows, result
destinations and scripts use `readTurnAssistantMessages(agentId, turnId)` to read the original
answer in the thread that ran the turn.

`RoutineCards` stores a side thread source in the SQLite command receipt for `routine.source`.
When it attaches a delivery, it records the destination, worker task ID and report setting in
the receipt for `routine.card`. A status change updates the same message by run ID. A quiet
success removes the card and keeps the run in History. When a user deletes a source thread,
the host keeps the result in the routine thread. It does not send the result to the main chat.

The host reads the creation, visit and card receipts for a page of threads in one query.
The optional Team API capability `routine-cards-v1` adds the routine ID and the member's
`routineThreadOpened` flag to task lists and task events. With view access, the task list
has `readOnly` in the list response and in each live update. The client skips the
queue and request calls that need chat access.
A client hides a thread only when
the flag is false. This keeps threads from older hosts accessible. The capability also adds
the report destination to routine completion events and the route
`/v1/routine-cards/stop`. The host checks chat access and the agent, routine and run IDs.
A stop on a completed card cannot stop a later run. If the provider session is gone, the
host closes the unfinished delivery. If the provider rejects the interrupt, the host cancels
the run and suppresses a late report. A request on a card opens the existing
review screen of the worker thread. Older peers keep their original task and event shapes.

Each side thread has the same Computer Use as the agent's chat when the agent has it on: a
`start_task` task, a branch, a routine thread and a channel thread (see
[channels](channels-and-messaging.md)). A side thread and the chat of one agent can then drive the
screen at the same time, as two agents can. The runs of a routine thread also keep the tools of
the chat that side threads do not have: `OpenBotToolRouter` does not count a routine thread as an
execution thread, so a run can call `await_event` and `start_task`. A side thread that the user
opened can call `await_event` too, but not `start_task`. A thread that the agent started cannot. A wait keeps no thread column: `AgentWaits`
finds the side thread from the mailbox message of the wait's request. `RoutineScheduler` sends a run
that names the wait to that side thread. It gives each other conversation with woken waits a
separate continuation message (`#wakeInRequestChat`). That message continues the wait and does not run the routine task
again. A failure there keeps the wait in the run's place and does not fail the run. `AgentTasks.waitThread` opens an archived side thread again.

`ThreadLifecycle.ensureThread` saves one provider session for each routine thread. Runs and
user replies in that thread share the session. Archiving the thread keeps the session binding.
After a restart, the host resumes the session. The source chat and other routines keep their
own sessions. Usage records use the ID of the saved session. Only a routine delivery without
a worker on the main queue uses `startTransientRoutine`. This keeps old queued deliveries
separate from the main chat.

The first run gets recent messages from its source conversation. The host includes the
current user request, even if the agent is still working on it. It skips copies of routine
reports. After the provider accepts the turn, the host keeps the source thread and last
message ID in memory for that session. Later runs get new messages only. The host reads
recent messages again after a restart, a source change, a failed or interrupted run, or
context compaction. If the user deleted the source thread, the host skips that context.

When a provider session is missing or must change, the new session gets recent messages
and results from the routine thread. This also covers threads from before session reuse.
The host limits these excerpts to 4,000 characters. The combined limit for routine history
and source messages is 8,000 characters. The current routine instruction follows the excerpts.

For a report, the host adds a digest to the next turn in the source conversation.
The routine session already has the answer. Each digest uses up to 1,500 characters, with
a total limit of 6,000. A permit orders writes and cleanup. If a digest arrives during a
turn, `unsentHandoff` keeps it for the next turn.

For a chat report, the host copies files to the destination and stores the report under a
stable message ID. If messages arrived after the run started, the report links to its card.
Only the destination counts the answer as unread. The worker emits `thread-turn-completed`
without ending the current chat turn. The desktop and phone read the answer from the worker.
A notification opens the conversation that received the report. Eligible scheduled runs can
retry after a restart under the existing missed run policy.

## Routine calendar feed

`src/main/routine-feed-server.ts` is a loopback HTTP listener that serves the routines of this
computer as an iCalendar feed (`src/main/routine-feed-ics.ts`) for Server Settings > Routines. It
runs only after the user makes a feed URL, and binds `127.0.0.1`. The URL is
`/routines/<token>.ics`, with an optional `?agent=<id>`: a calendar app cannot send a header, so the
token is in the path. `<userData>/openbot-routine-feed-v1.json` keeps the token, encrypted with the
secret storage cipher, and the port, so the URL stays the same after a restart. When the port is not
free, the listener takes a new one and saves it. **New URL** replaces the token, and **Turn off**
deletes the file. A wrong token gets 404. A request with an `Origin` header or a foreign `Host`
gets 403 before the token is checked. Logs never contain the URL.

The feed lists each run of the next 30 days of active routines as one UTC event, placed by the same
schedule code that fires the run, so it needs no RRULE or time zone rules. Nothing leaves the
computer: a calendar service that fetches feeds from its own servers, such as Google Calendar or
iCloud, cannot read it.

## Routine flows

A routine flow hands the answer of an agent routine on to other agents. The host keeps the flows,
and agents change them with their `openbot` tools. The desktop and the web client have no routine
canvas: the Routines view of the sidebar was removed. The host still serves the optional
`routine-flows-v1` and `routine-flow-stop-v1` routes (see [Routine flows](servers.md#routine-flows))
to clients in the support window that still show the canvas. The agent event `routine-flows-changed`
names the agent whose flows changed.

- `src/backend/routine-flows/` owns the three tables of migration 31: links, node positions and steps.
  The rows are written directly, not through `dispatch`, because a step holds the text that one agent
  gave another, and the event log is never deleted from. `hardDeleteAgent` removes the rows of a
  deleted agent; a deleted routine or run takes its rows by foreign key.
- `RoutineFlows` (`routine-flows.ts`) is an Effect service on its own managed runtime. It never
  listens to a provider. On a turn, queue or routine event it sweeps: it records the answer of a run
  that ended, settles each step whose delivery ended, and sends the next messages. Sweeps run one at
  a time, and one more after a sweep runs again for an event that arrived during it. Startup sweeps
  once, so a flow that a restart stopped continues.
- A link belongs to one routine and applies only to runs that started after it. An agent with several
  inputs waits for all of them and gets them in one message. An agent whose inputs all failed is
  skipped, so a failure never leaves a flow waiting.
- A handoff is a mailbox delivery from the routine (`RoutineScheduler.enqueueHandoff`). It names the
  same routine and run, but `reconcileDelivery` finds a run only by its own delivery, so the run status
  does not change. A `routine_report_failure` call in a handoff turn fails only that step, through its
  completed delivery's error, and the agents after it are skipped.
- Stop (`RoutineFlows.stopRun`) ends a run that has not ended. `RoutineScheduler.stopRun` first records
  the run as cancelled, so the end of its turn cannot change that, then cancels its queued delivery
  and interrupts its turn, also in the routine's side thread. A turn that cannot be stopped does not
  keep the run open. Then each running handoff step ends as cancelled and its turn stops, and each
  agent that has not started is skipped. Older clients send Stop through `routine-flow-stop-v1`.
- The canvas route gives routines of every trigger kind (`routine-flow-routines.ts`). A webhook
  routine carries its endpoint, event type and filters. Webhook config stays on the events API
  (`events-v1`), as in the routine settings.
- Agents read and change flows with the `openbot` tools `list_routine_flows`, `connect_routine_agents`
  and `disconnect_routine_agents` (`routine-flow-tools.ts`). `RoutineFlows` is built after the agent
  service, so the tool router reads it through a getter.

## Workflows

A workflow is a graph of steps that the user draws on the canvas of the Workflows page (the
`Waypoints` button of the page rail). It is not part of one agent: a graph can name several agents,
models, conditions, approvals and outputs. The host keeps the workflows. A joined desktop and the
web client use them through the optional `workflows-v1` capability (see
[Workflows](servers.md#workflows)). The agent event `workflows-changed` names the workflow that
changed, on this computer and on a joined host.

- `packages/ui/src/features/workflows/` is the canvas. It reads no application context: it takes
  the document, catalogs, run state and callbacks as props. Edits stay local for fast drags and
  undo, and the canvas gives the new document after each history step.
  `src/renderer/src/features/workflows/` holds `WorkflowsPage.tsx`, `workflows-port.ts` (the port
  over `window.openbot.workflows`) and `workflows-controller.ts`. The controller is the same for the
  page and the stories. It saves the graph 400 ms after the last edit, one save at a time on its
  base revision. A failed save keeps the edit for the next save. A change from another device, a
  conflict or a restore loads the graph again, and undo on the canvas gets the edits back.
- `src/backend/workflows/` owns the tables of migration 46: workflows, nodes, edges, versions,
  triggers, webhook triggers and receipts, runs, steps and output posts. The rows are written
  directly, not through `dispatch`, as for routine flows. `workflow-graph.ts` checks the graph rules
  (branch edges only from a condition, port types, limits). A graph can have loops. A save with an old revision
  answers the current graph as a conflict. The store keeps at most 50 versions: one when the newest
  is older than 5 minutes, one on a restore, and one when a run starts on a graph revision that has
  no version yet.
- `Workflows` (`workflows.ts`) is an Effect service on its own managed runtime. A run copies the
  graph. Each pass ends the steps that ended and starts each node whose inputs are in
  (`workflow-walk.ts`). Passes run one at a time; a pass runs after a turn or queue event, after
  each user action, and at startup. A node runs again when a node before it has a newer step, as
  after a retry. A retry uses the node's current settings, so a fix made after the failure applies;
  it uses the run's copy when the node is gone or is now another kind. An edge back to the start of a group of nodes that each reach the
  others (`workflowLoopEdges` in the contracts) is a loop. The start is the entry from outside the
  group; when more than one node is an entry, it is the leftmost entry on the canvas, then the
  topmost, then the first that the walk reaches. The edge order does not change it. When its source
  is done and newer, the earlier node runs again with that answer as one more
  input. A loop has no pass limit. It ends when a condition takes the other branch, a step fails or
  is rejected, or the user stops the run. The canvas marks a loop with no condition as endless.
- An agent step is a routine handoff (`AgentService.enqueueRoutineHandoff`, with the workflow as the
  routine) and ends when its delivery ends. Its tokens count under the agent. A model step and a
  condition run in a process without tools; a condition must answer yes or no, and only the edges of
  that branch stay active. That process (`warm-generations.ts`) stays for 5 idle minutes, so the
  next step does not start the provider again. Each step still starts a new ephemeral thread, so no
  step sees the text of another. The process stops when the provider's main client stops or
  changes, after a failed step, and at shutdown. The tokens of these steps count under one reserved
  usage row, `WORKFLOWS_USAGE_ID`, beside the agents. An
  approval waits for the user; a rejection stops the run. An output shows a desktop notification or
  posts to a messaging place.
- `WorkflowTriggers` (`workflow-triggers.ts`) gives schedule triggers to the routine timer as an
  extra due source. An occurrence is skipped while the workflow has an open run, and missed
  occurrences become one run. A schedule trigger gives the next steps the run time in UTC and in
  the time zone of the trigger, the same "Local time of this run" line that a routine prompt has.
  A manual run of a schedule trigger gives its start time. A webhook trigger has a route of its own owner kind (`workflow`); see
  [Route lifecycle](events.md#route-lifecycle).
- A GitHub trigger starts a run for each event of the OpenBot GitHub App that matches it
  (`github-matching.ts`); see [Workflow GitHub triggers](events.md#workflow-github-triggers). A
  GitHub run blocks only its own issue or pull request: a second event for the same item waits, and
  events for other items run at the same time. Schedule and webhook triggers keep one open run per
  workflow. A GitHub output (`github-output.ts`) changes GitHub as the App's bot through
  `src/main/github-rest.ts`, with 10 actions. "Agent chooses" asks a model to choose labels or a
  person from the repository's own lists, and drops other values. `workflow_github_actions` keeps
  each change, so a restart does not post a comment, review or issue again. When a Discord mention
  started the run, a new issue or a comment links the files of the mention and of the message that it
  replies to (`discordTriggerFiles` in `discord-matching.ts`). GitHub has no attachment API for an App
  token, so `attachFiles` in `github-rest.ts` commits them, before the change is recorded as sent, with the Git Data API to the orphan `openbot-attachments` branch, which has no workflow files
  and so starts no Actions. A file that it cannot copy keeps its Discord link, which expires.
- An email trigger starts a run for each new email in a mailbox of the Email page that matches it
  (`email-matching.ts`): folder, sender (addresses or `@domain`), a word of the subject, and only
  mail with files. The email watcher gives only mail that arrived in the last 24 hours and skips mail
  from the mailbox's own addresses. It also skips automatic replies (`Auto-Submitted: auto-replied`,
  `Precedence: auto_reply`) and other automatic mail from a mailbox of the same server, so two
  workflows cannot answer each other without end. The folder choice shows only the inbox and the
  folders that a sender rule of the Email page moves mail to, because the watcher sees only these.
  Mail that arrives while OpenBot is off is not given. A workflow
  keeps one open run: another email is skipped, and the same email (its `Message-ID`, or folder and
  UID) starts no second run. The run payload is the email as data, not instructions, with at most
  `WORKFLOW_EMAIL_BODY_LIMIT` characters of text. An email output replies in the thread of the
  trigger email or sends a new email to the `To` addresses with a subject, and sends it or saves it as
  a draft. `To`, the subject and the message take `{{name}}` values, such as `{{from}}`. It uses the
  trigger's mailbox (`connectionId: "trigger"`) or a chosen mailbox, through its SMTP server. A sent
  reply has `Auto-Submitted: auto-replied` and a sent new email has `Auto-Submitted: auto-generated`.
  On the board, a new email output after an email trigger replies with the trigger's mailbox; with no
  email trigger before it, it sends a new email, and "Reply in the thread" shows a warning. A trigger
  or output takes the only mailbox when the server has one. The board offers email steps only while
  the server has a mailbox. The "Answer new email" template (`workflow-start.tsx`) saves the agent's
  reply as a draft. The "Add node" search also matches the trigger and output type names. While Email is off, the step fails with
  `error.workflow.emailDisabled`. It has no row in `workflow_output_deliveries`: it sends at most once, and a restart
  during the send fails the step as interrupted, so the error asks the user to look in Sent first. A
  graph with an email node has workflow format 5. Export clears a chosen mailbox, and a transfer asks
  for a new link.
- Typed answers (`ipc-workflow-answers.ts` in the contracts, `workflow-answers.ts` in the backend) are
  plain text in `node.fields`, so the wire and the database do not change, and a client that does not
  know them keeps them. `answer` on an agent, a model step or a webhook trigger lists the fields of
  its answer, one for each line as `name: type`: `text`, `number`, `integer` (`int`), `yes/no`,
  `list`, or labels such as `high|normal|low`; `name?` is optional. Values are strict: a number is a
  JSON number or decimal text, an integer is a safe integer, and a list is a JSON array. A model or
  agent reply with no JSON object, or with a key that is not a field (names are case-sensitive), is a
  problem. A model step asks for one JSON object and tries once more with the problems. When the
  provider client has `structuredOutput` (Claude), the model step also gives the JSON Schema of its
  fields (`workflowAnswerJsonSchema`): the toolless turn sends it as `outputSchema` on `thread/start`,
  and the Claude adapter sets the SDK `outputFormat` and returns the structured output as the reply.
  Codex is not given the schema because a custom Codex endpoint can refuse it; Pi and the ACP
  providers have no such option. They use the prompt and the parser. An agent step
  asks the agent to call the catalog tool `workflow_answer` (`{"answer":{…}}`). The tool finds the
  running agent step from the deliveries of the turn, checks the answer at once and gives the problems
  back, so the agent corrects it in the same turn. The last answer that fits goes in the `output`
  column of the running step and is the result when the turn ends. When the agent does not call the
  tool, the step reads the last JSON object of the reply, gets one more handoff (key
  `workflow-step:<id>:answer`) and then fails with `answerInvalid`. The step keeps the checked JSON as its output. A webhook trigger checks
  the request body when it arrives and answers 400 when a field is missing or wrong, or when a key
  differs from a field only in case; other extra keys are dropped. `check` on a
  condition (`priority = high and count > 2`, `urgent`, `not done`, `title contains "refund"`, joined
  with `and` and `or`) tests the answers before it and makes no model call. `{{name}}` in an agent
  task, a model prompt or system text, an approval question, or the message, title, labels or person
  of an output takes the value of that field. An output with a message sends the filled message in
  place of its input; a GitHub output with `item: input` reads the number from the message. Only
  the names that a connected step before it declares are replaced. A schedule, GitHub, Discord,
  Telegram, Slack or email trigger with no answer spec gives fixed fields (`workflowTriggerFields` in
  `packages/contracts/src/ipc-workflow-trigger-fields.ts`), read from its event JSON or, for a
  schedule, from its run text (`workflowScheduleRecord`). These built-in fields do not make the
  step typed: an unknown `{{name}}` after such a trigger stays as it is. A declared field with the
  same name wins. When a connected step before it
  declares answer fields, an unknown `{{name}}`, a check field that no step gives, a bad answer spec
  or a type conflict fails the step before it runs (`answerSetup`); with no typed step before it,
  `{{...}}` text stays as it is, as in released workflows. A join keeps its released walk, but a step
  fails with `answerSourceEnded` when a required field that it uses comes only from steps that
  failed or were stopped, or skipped after a failure (`stepAnswerGap`). A field that a skipped
  branch did not give stays empty. In a check, a missing value makes every test false except
  `not name`. In a model or agent text, a text value comes in JSON quotes and a list comes as a JSON array,
  because they can hold text from outside OpenBot, also when a model or an agent copies webhook text
  into its answer. An approval question is for a person, so it gets plain text. In a check, a quote
  starts only at the start of a value, so `it's` is a word. A step reads the answers of the connected steps before it, through conditions and
  approvals, in run order (`workflowAnswerSources`); an output shows them as `name: value` lines.
  In a manual run, the trigger reads its answer from the run input as a JSON object. When the run
  input is given (`run_workflow`), `startRun` checks it against the answer fields of each trigger
  that runs (`runInputProblems`, as strict as a webhook body) and refuses the start with
  `runInputInvalid`; a run with no input starts as before. A retry keeps the answer spec of the run
  graph, also when the saved workflow has a newer one (`withRunAnswerSpec`), because the steps after
  it read the answer with that spec. "Run one step" refuses with `sourceNotDone` when the newest
  done, failed or stopped attempt of a step before it failed or stopped (`latestSettled`); it does not
  use an older answer in its place.
  `edit_workflow` refuses an edit that adds an answer problem (`workflowAnswerProblems`) and tells
  the agent how to correct it; an unknown `{{name}}` only adds a note to the result. Two of these
  problems come from the paths into a step (`workflowNamePathProblems`). The check tries each
  trigger before the step and each yes/no outcome of the conditions before it, on the edges without
  the loop backs. `path`: on some paths no step before it gives a required field that it uses, for
  example another branch, another trigger, or the first pass of a loop; a field marked optional
  (`name?`) does not count. `repeated`: two steps that give the same field can both run in the same
  pass. The check stops when the triggers times the condition outcomes before the step are more than 256. Both problems only refuse new edits and
  show on the canvas; a run does not fail a step for them, so saved workflows run as before. The canvas edits
  these fields from the node toolbar and shows the same problems on the node, only on a host with
  `workflows-answers-v1`.
- A restart keeps approvals and agent steps, because their state is in the database and the
  mailbox. The first pass fails a model step that was running, and ends a run that was stopping. An
  agent step fails with `agentMissing` when its agent is deleted. A post that did not start is sent; a
  post that was on its way fails as uncertain, and the user retries the step.
- An asset node with no file, a file output node and a message trigger node are kept in the graph but
  do not run yet (`unsupportedNode` in `workflow-walk.ts`); a run that reaches one fails with
  `nodeUnsupported`.
- Copied steps record the server of the canvas (`copied` in `workflow-clipboard.ts`, the `server` prop
  of `WorkflowCanvas`). A paste on another server clears every id field of the node registry
  (`workflowFieldsWithoutIds`) except a connection or place that follows the trigger. Each paste and
  duplicate gives the step fields of the registry (`workflowStepFields`: `firstFrame` and `lastFrame`)
  the new node ids; a field that names a step outside the copy is cleared unless the copy keeps its edge.
- The instance transfer (`instance-transfer-workflows.ts`) remaps with the same registry: agent and
  channel ids become keys and then new ids, connections and file ids are cleared, and a value that
  follows the trigger stays. Each workflow in the file has its graph `format`. Import keeps a step of
  an unknown kind as a locked note with its fields, drops the edges that this version cannot read, and
  warns that the workflow needs a newer OpenBot. Each workflow goes through `parseCreateWorkflow` (the
  1 MB limit) and is created paused.
- Agents use workflows with six `openbot` tools (`workflow-tools.ts`): `list_workflows`,
  `read_workflow`, `edit_workflow`, `delete_workflow`, `run_workflow` and `read_workflow_runs`. They
  are not in the visible set, so before `tool_search` finds them they cost only their names. A search
  word `workflow` or `workflows` gives the schemas of all six, and no other schema or guidance, so one
  search covers a build, a run and a delete. The release notes call the Workflows board the Canvas, so
  `canvas` or `canvases` also gives the six schemas, but keeps the other results: the word can also
  mean the Routines canvas or a canvas on a web page. A read gives only the runtime fields of each node and no
  positions, unless the agent asks for the layout; then each node has its position and card size. A run read gives each step's kind and a short label
  (the agent id, prompt, rule or question), so the agent does not read the workflow again. Each step
  also has its id and, when the step saved them, the settings it used (long text cut at 600
  characters) and its inputs: the node, the port type and the step that gave the text. The newest
  steps that `run_workflow` with `only` or "Run step" started, with no run, come in `steps`.
  `run_workflow` with `fromNodeId` and `only: true` runs that one node with the newest answers before
  it (`Workflows.runStep`), and takes no `input`; the call key is the request id, so a repeated call
  starts no second step. A separate tool would cost more context bytes for each agent. An agent can add `image` nodes:
  `media` must be `image` or `video`, and `model` must be empty, a catalog model (`sunra-` or
  `higgsfield-`), or a `WORKFLOW_MEDIA_MODELS` id that can make that media. The tool refuses any other
  value and names the ids to use. `asset` nodes stay out: they need a file that the person uploads.
  `edit_workflow` takes a list of operations (add, update, move, remove, connect, disconnect) and saves
  them as one graph with `saveGraph`; a `ref` names a new node for later operations in the same call.
  The host places nodes, so the agent sends no coordinates. The layout uses the card width of each
  kind (`CARD_SIZE` in `workflow-tools.ts` copies `workflow-nodes.css`, or the node's `size`) and
  leaves a 120 px column gap and a 64 px row gap, so each connection and its port chips show. A new node
  goes one column right of the node before it, at the same top; a condition's "no" child goes below its
  "yes" child; a node with no input goes below all nodes. After the operations, a new node that a
  later `connect` links is placed again: a node put between existing nodes moves them and the nodes
  after them right by its column. A workflow with no steps before the call, or a call with `tidy`,
  gets a full layout: a column for each step after its inputs. Locked nodes, text, notes, shapes and
  nodes that the agent placed stay. Bad arguments, a graph rule, an unknown agent or a locked
  node is a tool failure that the model reads. On a conflict, the operations apply once more to the newer graph.
  `Workflows` is built after the agent service, so the tool router reads it through a getter.
- A tool create or save adds the agent's id to the local `workflows-changed` event. The canvas then
  plays the change (`workflow-build.ts`): a cursor with the agent's name and avatar colour goes to
  each node that the agent added, changed or moved, in graph order, and the node and the connections
  that it completes show one after the other. The Workflows page opens a workflow that an agent made
  while the page is open. A click on the canvas, reduced motion or an agent that the catalog does not
  know stops or skips the play. `workflows-v1` still sends only `workflowId`, and its decoder drops
  the agent id, so a joined desktop reloads the graph with no play.
- As for channels, only a person's message can use `edit_workflow`, `delete_workflow`,
  `run_workflow`, in the agent's own chat or in a side thread that the person opened or branched
  (`AgentTasks.isPersonThread`: origin `user`, no routine, no messaging link or channel). A routine or
  workflow run, an external chat, a thread that the agent started or an agent message gets a tool
  failure: a run can carry text from outside, such as a webhook body, and a run can send messages and
  post to outside services. Reads stay open. No tool waits for a run, so the guidance tells the agent
  to read the run once and report what still runs.
- A team member's message on a server can use all workflow tools with the rights that the member has
  on Workflows (`workflow-access.ts`, the same rules as `workflows-v1`): a change or a delete needs the
  manage level for each step agent, before and after the change, a run needs the chat level, and only
  an owner or admin can add or change an output to a messaging place or a step that needs an admin.
  Only an owner or admin reads a webhook URL. A member does not see a workflow that names an agent
  that the member cannot access, or that this app cannot read; a non-admin member also does not see
  one that names a deleted agent. Run steps of an agent that the member cannot access are left out.
- `delete_workflow` also waits for the person's approval card (`awaitToolApproval` with `alwaysAsk`),
  also for an agent with Full access: a delete loses the runs and versions. A decline is a tool
  failure that tells the agent not to try again. The guidance tells the agent not to ask in chat
  first, so the person answers once. `scripts/agent-workflow-gate-e2e.ts` checks both rules.

## CRM

The CRM page keeps the leads and customers of the host, with their statuses, tags, plans and
payments. Only an owner or admin uses it, on this computer or on a joined server through the
optional `crm-v1` capability (see [CRM](servers.md#crm)). The agent event `crm-changed` names no
customer; a client reads the CRM again.

The CRM is an experimental feature. An owner or admin turns it on in Server Settings > Experimental;
the switch is off by default and is kept in `openbot-crm-v1.json` in the user data folder
(`src/main/crm-preference-store.ts`). While it is off, the clients hide the CRM, the CRM tools refuse
each agent call with `error.crm.off`, and the payment source sync does not run. The data stays. The
tools stay in the tool list, so the prompt does not change with the switch. The instance transfer
does not move the switch.

- `src/backend/crm/` owns the tables of migration 63 (`crm-schema.ts`). The same SQL makes the
  tables of a new database. The three built-in statuses (`lead`, `customer`, `former`) have no label,
  so the client shows the catalog name; they cannot be renamed or deleted. A customer `number` and a
  payment `number` (the invoice number) are not given again after a delete, because an agent can
  have seen `Customer 32`.
- Amounts are whole minor units of the customer's currency, and totals are per currency. A due date
  is a calendar date (`YYYY-MM-DD`). A plan makes its first open payment when it is made. A paid
  payment of a monthly, quarterly or yearly plan makes the next one, when the plan has no other open
  payment and the next date is not after its end. Marking it unpaid keeps that next payment.
- `Crm` (`crm.ts`) is an Effect service on its own managed runtime. `apply` takes one `CrmChange`,
  writes one activity row for each customer that it changes, and calls `changed()` once. A customer
  update names the `revision` that it read; a stale one gets `{ ok: false, conflict: "revision" }`
  and writes nothing.
- Agents use four `openbot` tools (`agent/crm-tool.ts`): `crm_find`, `crm_customer`,
  `crm_payments` and `crm_propose`. They are not in the visible set. Only agents that an owner or
  admin let in (`crm_agent_access`) get answers. A turn from a remote member is refused, and so is a
  turn in an external chat (Slack, Telegram, Discord) or a channel thread, whose readers can be people
  who are not owners or admins. An agent that an active member (not an owner or admin) can see is
  refused too (`HostService.agentVisibleToMembers`): the member reads the agent's chat and can add a
  routine to it. A routine run of an agent that no member can see can read the CRM. An agent
  never writes: `crm_propose` stores a pending proposal, and an owner or admin approves or rejects it
  on the page. An approved proposal applies as the person who approved it, and its activity names
  the agent. Amounts in tool input are decimal text in the customer's currency.
- `crm-agent-view.ts` hides the private fields: a private name reads as `Customer <number>` and other
  private values as `hidden`. A search does not match a private value, so an agent cannot test a
  guess. CRM data does not go to the shared agent data tables.
- A payment source fills the CRM with no agent and no approval. `crm-source.ts` owns the sync and the
  matching; `crm-stripe.ts` is the only adapter. The Connectors button on the CRM page opens the
  dialog. The right-click menu of a pinned CRM rail button also has Connectors (`onCrmConnectors` in
  `PageRail.tsx`); the page takes that request once. The More menu has no right-click menu, so the
  page button is the path that always works. The dialog lists
  each `CRM_SOURCE_KINDS` entry with its state, adds a search field from 8 entries
  (`CrmSourceDialog.tsx`), and a row opens its connect or status page in the same dialog.
  "Create key in Stripe" opens the Stripe key page
  with the name and the Read permissions filled in (`SOURCE_KEY_PAGE`). An owner or admin pastes the
  restricted key (`rk_live_` or `rk_test_`; a secret `sk_` key is refused). The host checks that the
  key can read customers, invoices, subscriptions and products, keeps it in `crm-stripe-key.json`
  (system cipher, `src/main/application-services.ts`), and pulls every 5 minutes and on Sync now.
  Each sync reads all again: the active subscriptions, the open invoices, the invoices paid in the
  last year and the customers, then each open CRM row that the lists did not have. There is no event
  cursor, so a missed change cannot stay missed. No webhook: Cloudflare and Stripe never call the
  host. One sync runs at a time, and a failure sets an error code; the next tick tries again.
- Each copied row has `source_id` and `source_ref` (`stripe:cus_…`, `stripe:sub_…`, `stripe:in_…`). A
  Stripe customer links to the CRM customer with that ref, then that `stripeCustomerId`, then one
  unlinked customer with the same email, else it is imported. Stripe owns the plans and payments that
  it made: people and agents cannot change them, and a proposal that targets one is closed as
  rejected. A linked customer keeps its CRM edits, but its Stripe ID is locked. A deleted linked
  customer goes to `crm_source_ignored`, so the sync does not import it again. A subscription or
  invoice in another currency, or with a billing interval that the CRM does not have, is skipped and
  counted. Disconnect deletes the key and the source; the rows stay and become editable, and a new
  connection links them again by `source_ref`.

## Email tools

Agents read, search, sort and send the mail of the Email page with `email_mailboxes`,
`email_find`, `email_read`, `email_update`, `email_organize`, `email_templates` and `email_send`
(`agent/email-tool.ts`). `email_read` gives the web link of each conversation that it reads. The `sendMode` argument of `email_mailboxes` sets the send mode. A send waits for a press on a confirm card, which every
member may press. When the user lets the agent send without asking, the card sends by itself after
a countdown. See [Agents](email.md#agents).

## Hidden agents

A user hides an agent from its sidebar menu to take it out of the list. The agent keeps its thread,
files, memories, settings, pin and section, and it keeps working: it gets messages on each path
(IPC, channels, MCP `send_message`, the automation server and external messaging), its routines run,
its queue drains, it routes and does channel work, and other agents see it in `list_agents`, the
teammates prompt and mentions. `AgentSummary.hiddenAt` is in `projection_agents.agent_json`, so the
state needs no SQL migration and a duplicate does not copy it. The host reads the flag only to list
the hidden agents and to lower their notifications. A hide or a restore changes no routine and no
queue.

A client keeps a hidden agent in the collapsed "Hidden" group of the sidebar, and out of the dock and
the ⌘1-9 order. It stays in the mention picker, and its unread replies count for "Mark all read". A
hidden agent that waits for the user (a question, an approval or a browser
handoff) shows in "Needs you". When the server level is "all" and the user set no level for the
agent, a hidden agent notifies at "needs-me" (`agentNotificationLevel`), on the desktop, the web
client and the host's push to a phone. A failed turn does not notify at that level.

Up to version 0.68.0 a hide stopped the agent: the host refused its messages with
`error.backend.recipientHidden`, held its queue and did not run its routines. The first start of a
later version turns off, one time, each active routine of an agent that is hidden then
(`AgentRoutineStore.pauseForAgentsHiddenBeforeWork`, with the command receipt
`routine:hidden-agent-pause:v1`), so the update starts no routine that the user stopped. The user
turns each one on again. The queued messages and channel tasks of such an agent run at the update.
A transfer file from such a version has `preferences.hidden` and no `preferences.hiddenWorks`; the
import then adds the routines of that agent turned off (`hiddenAgentWasStopped`).

IPC `agent:hidden:list` and `agent:hidden:set` change the state, and the event
`hidden-agents-changed` carries the whole list. A joined desktop, the web client and the mobile app
use the optional `agent-hidden-v1` capability
(`packages/contracts/src/team-protocol/agent-hidden-v1.ts`). Any member reads the list; only an
owner or an admin hides or restores an agent on a host. `/v1/agents` and the released agent codecs
do not carry `hiddenAt`. A host that keeps a hidden agent at work also advertises the optional
marker capability `agent-hidden-work` on protocol 9. It adds no route. Without it, a client shows a
hidden agent as paused ("Paused since"), keeps it out of "Needs you" and the mention picker, and does
not lower its notifications, because that host stops the agent. `scripts/agent-hide-restore-e2e.ts` checks the
routes, a message and a routine run of a hidden agent, and the one-time step.

## New agent welcome

A new agent starts with a setup message from `agentWelcomeMessage`
(`packages/contracts/src/agent-welcome.ts`), not with a message from the user. The chat does not show
it; until the welcome turn starts, the queue snapshot reports `welcome: true` and the chat shows the
agent's working line. The agent writes in the app language, or in the language of its profile. Its welcome is the text
of one question (`AskUserQuestion` on Claude, `openbot.ask_user` on other providers) with three first
tasks and free text. The answered question card keeps that text, so the welcome stays in the chat
after the answer; text written before a question goes back into the turn's steps. When the iPhone
onboarding has a first task, the setup message asks only for a welcome, and the task follows as the
user's own message. A local create always marks the message; a remote host does
it when the client sends `agent-welcome-v1` (see [Team API](team-api.md)). Agents that other agents
create keep a visible first message.

## Exact agent colours

An agent can have an exact colour, `avatarColor` (`#rrggbb`, lower case). The store also keeps the
nearest released `avatarHue`, so an older app draws a near colour. `avatarColor: null` removes the
colour. A hue change without a colour removes the colour too.

The released Team API codecs remove `avatarColor`. A joined desktop and the web client use the
optional `agent-colors-v1` capability (`packages/contracts/src/team-protocol/agent-colors-v1.ts`,
protocol 9 only). Host route `routeAgentColors` (`src/main/team-api/route-agent-colors.ts`):

- `POST /v1/agent-colors` gives `{agents: [{agentId, color}]}` for the agents that the member can
  see. An agent that is not in the list draws its hue.
- `POST /v1/agent-colors/set` takes `{agentId, color | null}`. It needs manage access to the agent,
  as the avatar on the released agent route, and goes through `agents.updateAgent`.
- After each `agents-changed`, the host sends `agent-colors-changed` with the whole list to each peer
  that has the capability, without the agents that the peer cannot see. It sends the list also when
  no colour changed, so a peer that can now see an agent gets its colour; a client ignores a list
  that did not change. A peer that declares the capability on the event socket gets the list at once.

The main process of a joined desktop keeps the last list of each server
(`RemoteServerEventRefresh`). It puts the colours into each `agents-changed` list and each agent
result, so the renderer does not get `agent-colors-changed`. A save with a colour or `null` calls the
set route first. With a colour, the released `PATCH` then leaves out `avatarHue`, because a hue on
that route removes the colour. With `null`, the hue stays on the `PATCH`. A server without the
capability gets only the hue. A create sends the hue, then sets the colour; a failed colour change
does not fail the create. The web client (`web-runtime.ts`, `web-client-context.tsx`) does the same
and keeps the list in its state.

## Agent chat colours

An agent can have a chat colour, `chatColor` (`#rrggbb`, lower case), for its chat bubbles. It is
not the avatar colour, and it does not change `avatarColor` or `avatarHue`. `chatColor: null`
removes it. The colour is in `agent_json`, and an instance transfer carries it. A team member record
has an optional `chatColor` that comes from the member's account.

The released Team API codecs remove `chatColor` from agents, `/v1/members` and presence. A joined
desktop and the web client use the optional `chat-colors-v1` capability
(`packages/contracts/src/team-protocol/chat-colors-v1.ts`, protocol 9 only). Host route
`routeChatColors` (`src/main/team-api/route-chat-colors.ts`):

- `POST /v1/chat-colors` gives `{agents: [{agentId, color}], members: [{memberId, color}]}`: the
  agents that the member can see, and all members (at most 100).
- `POST /v1/chat-colors/set` takes exactly `{agentId, color | null}`. It needs manage access to the
  agent and goes through `agents.updateAgent`. No route sets a member's colour.
- The host sends `chat-colors-changed` with the whole list after each `agents-changed`, after each
  presence change, and when a peer declares the capability. Each peer gets the list without the
  agents that it cannot see, and only when its list changed.

The main process of a joined desktop keeps the last list of each server
(`RemoteServerEventRefresh`). It puts the agent colours into each agent list and agent result, and
the member colours into each presence snapshot and members list. The renderer does not get
`chat-colors-changed`. A save with `chatColor` calls the set route before the released `PATCH`. A
server without the capability refuses a change of only the chat colour with
`error.team.chatColorsUnsupported`; with other fields, the other fields change. The web client
(`web-runtime.ts`, `web-client-context.tsx`) does the same and keeps the list in its state.

## Sidebar folders

The sidebar groups chats in folders. In the stored layout and the released contracts a folder is a
section. A section can have an optional `parentId`, so a folder can hold folders: three levels in
all (`SIDEBAR_FOLDER_LEVELS`). The layout stays in `sidebar-layout.json`; the field needs no file
version and no SQL migration.

`SidebarLayoutStore` rebuilds the tree after each action and at load (`sidebarFolderParents`,
`sidebarFolderTreeOrder`). A parent that is unknown, that makes a loop or that is too deep counts
as absent, so the folder goes to the top level and keeps its chats. An older version keeps the
field in the file but does not maintain it. The store writes the file only on a change. `create`
takes a `parentId`, and `nest` puts a folder with its folders in a parent before a sibling. A delete
moves the folders and chats of the folder to its parent; at the top level the chats have no folder.
The store refuses a fourth level, a folder that goes into itself, and a sibling of another parent.

The renderer shows folders when the server can nest them (`foldersSupported`). A nested header shows
"Parent / Name", and the headers stay at the top when the list scrolls. A joined desktop, the web
client and the mobile app use the optional `sidebar-folders-v1` capability
(`packages/contracts/src/team-protocol/sidebar-folders-v1.ts`), protocol 9 only. Its routes take the
released actions, `parentId` on `create`, and `nest`. A peer with the capability gets
`sidebar-folders-changed`; other peers get `sidebar-layout-changed`, and the released
`/v1/sidebar-layout` routes leave out `parentId`. A peer without the capability shows each folder at
the top level, and its changes keep the parents. The iPhone app shows nested folders as one list,
as the desktop does: "Parent / Name", a folder icon, and the unread count of a closed folder. A closed
folder hides the folders in it. With the capability, its folder menu has "New folder inside" and
"Move to" (`nest`). An instance transfer creates each folder at the top level, because its
file has no field for the parent.

On the desktop app, ⌘1-9 (Ctrl+1-9 on Windows and Linux) opens the first nine agents in the
order that the user arranged: pinned agents, then the folders (`sidebarAgentOrder`). The "Needs you"
and "Unread" groups and the "recent" chat order do not change the numbers, so a number keeps its
agent when the agent is read or starts to wait. Channels, agents in a closed folder and hidden agents
get no number (`agentJumpOrder` in `src/renderer/src/features/sidebar/WorkspaceSidebar.tsx`).
⌃⌘1-9 (Ctrl+Shift+1-9) switches the server; up to version 0.90.0 it used ⌘1-9. Ctrl+Alt is not
used, because AltGr sends it and types characters on many keyboard layouts.

## Browser profile

Agent settings > Advanced selects the browser profile of an agent: Shared or a named profile
that other agents can also use. For a joined server, an owner or admin sees the select when the host
serves `browser-profiles-v1`; the agent summary does not carry the profile, so the panel reads it
from the host. "Only this agent" shows only for an agent that already uses it. A change closes the agent's open tabs. "Manage" opens
the Browser profiles section of the settings of the agent's server (`ServerBrowserProfilesPanel`), which adds,
renames, changes the color of, clears and deletes the named profiles. It lists Shared first, with
its agent count and no actions. A joined server without the capability has no section. The select, the browser toolbar and the tabs show the color of a named profile. A delete moves
the profile's agents to Shared. The agent has no tool to change its profile, and tool results do not
name it. The phone shows the choice in Agent info > Advanced > Browser profile, with "New profile",
which adds a profile and gives it to the agent, and "Manage profiles". The desktop, the web client and
the phone read the profiles again on `browser-profiles-changed` (`browser-profiles-events-v1`). See [Browser sessions](browser.md#browser-sessions) for the storage and the partitions.

## Agent threads

A side thread (in code and on the wire still a **task**) is a separate execution thread of one agent.
The agent keeps one identity, workspace and provider settings; each side thread has its own provider
thread, conversation, queue, progress and result. The agent's own chat is its main thread and has no
side thread row. `projection_agent_threads` (`src/backend/agent-threads/agent-thread-store.ts`,
migration 47) holds one row for each side thread, with its title and the source of the title
(`auto`, `agent` or `user`). Migration 47 moved every task of `projection_agent_tasks` (migration 38)
there: a closed task became an archived thread, and the task id stays as `legacy_task_id`. The task id
of a side thread is `legacy_task_id ?? thread_id`, so a stored mailbox message and a released client
that name the task still find it. A mailbox message with a `taskId` belongs to that side thread, and `DrainScheduler` drains each task as its own lane. The main chat
lane does not count toward the task limit. At most `limit` task turns of one agent run at the same
time. `agentTaskLimit` gives the limit: the agent's local `taskLimit` setting (1 to
`AGENT_TASK_LIMIT_MAX`, 4, in `agent_json`), else the host default. The host default is the
`agentTaskLimit` of `HostTurnLimitsPreferenceStore` (`openbot-host-turn-limits-v1.json`, 1 to
`HOST_AGENT_TASK_LIMIT_MAX`, 64), else `AGENT_TASK_LIMIT_DEFAULT` (4). Desktop and web agent settings do
not show the agent's own limit; Server Settings > General sets the host default. Mobile and older
desktop apps still read and set the agent's own limit on `agent-task-limit-v1`, and the host keeps it.
The frozen `agent-tasks-v1` wire carries 1 to 4, so the host sends a higher limit there as 4. A provider whose
descriptor has `concurrentTurns: false` (custom ACP agents) gets 1, and its chat and tasks run one
turn at a time. Other task messages wait with a `hold` reason: `task-limit`, `agent-restarting`,
`usage-limit`, `server-busy`, `agent-busy` or `one-turn`. The server-wide `TurnSlots` limit is
separate: `MemoryHold.turnLimit` gives the `turnLimit` that an owner or admin chose (1 to
`HOST_TURN_LIMIT_MAX`, 128, also above the automatic value, or `"unlimited"` for no limit), else the
memory value of a server (2, 8 or 16), else no limit on a desktop computer. Low memory still holds a new turn. Server Settings > General
reads and sets both host values on `host-turn-limits-v1` (owner or admin), and a save drains the
queues again, so a higher limit starts waiting turns at once.

The chat header shows a tab for the main thread and one for each open side thread, a "+" button and a
menu of all threads with an "Archived" group (`packages/ui/src/features/conversation/threads/`). The
user starts a side thread with "+" (a draft tab that becomes a thread with its first message) or moves
a queued message to one ("Run in new thread"). Which tabs are open, their order and the open tab are
kept per device in `localStorage` (`openbot:thread-tabs:v1`, server id → agent id); closing a tab
does not change the thread. Archive is the task close; opening or sending to an archived thread
restores it. Rename sets a `user` title, which later messages do not change. Delete hides the thread
at once and shows an Undo toast; when the toast ends, `AgentService.deleteTask` cancels the queued
messages and deletes the thread with its conversation, attachments, event history and provider
session. It refuses a thread with a running turn. The main thread has no archive, rename or delete.

An agent reads its other conversations with `openbot.history_search` and `openbot.history_read`
(`src/backend/agent/history-tools.ts`). Memory keeps facts, not a log of work, so these tools answer
"what did we do today?". `history_search` without `query` lists the own chat (`taskId` `main`) and the
side threads, open and archived, with activity since `after` (`24h`, `7d`, a date or an ISO time),
the newest first, each with its last request and reply as redacted excerpts. With `query` and no
`taskId`, it searches the current conversation first, then the own chat and the 8 newest side
threads, and gives each match from another conversation its `taskId` (`searchAll`). Its `nextCursor`
continues only the current conversation. With `query` or with `history_read`, a `taskId` names one
conversation; a `taskId` without `query` reads that conversation's newest messages. Models often skip the tool
description, so the search of all conversations makes their first call work. Each conversation is
readable only after its latest context reset. The router (`openbot-tool-router.ts`) allows a
`taskId`, the list and the search of all conversations only from the own chat or a side thread of the
same agent: a messaging chat, where other people write, searches only itself, and a channel gets no
history.

"Branch from here" (`AgentService.branchTask`, `AgentTasks.branch`, `AgentThreadStore.branch`) makes a
new side thread of the same agent from the last agent message of a finished turn, in the main thread
or in a side thread. The button and the message menu item are off while the source has a running
turn. One dispatch copies the messages through the end of that turn, with new message ids, and writes
one `thread.branched` snapshot event. It copies no usage rows, deliveries or reactions; a reply link
and an attachment move to the copy, and each file is copied as a generated attachment of the branch.
Migration 48 adds `branch_source_thread_id`, `branch_source_message_id` and
`branch_through_message_id` to `projection_agent_threads`: all three are set, or none. The link stays
when its source is deleted. The title is "{source} #N", or the last user message for a branch of the
main thread. The `requestId` of the client makes a retry answer the same branch. The member has read
the copy through its last message, and the new tab opens with focus. A divider "Branched from
{source}" follows the copied messages and opens the source at that message. The thread menu shows
each branch under its source. The branch has no provider session, so its first turn gets a handoff of
its own transcript, with a note that workspace files were not rolled back. A branch counts toward the
open-thread limit.

The agent starts a side thread with the `start_task` OpenBot tool, up to 8 open tasks. On desktop and
the web, it opens as a tab of the agent and does not take focus. An agent has at most 50
open tasks (`INPUT_LIMITS.agentTasks`, the size of the task list), so each open task stays visible. Below that
limit, `start_task` archives nothing. When a new task would leave no free place, it archives the oldest
idle tasks that the agent started, that hold no teammate request and that have no message from a person,
to keep one place free for a new thread of the user, a branch or a routine (#20815). When no task
qualifies, the new task can take the last place, and at the limit `start_task` fails. When the user starts a
new thread or a branch, or restores a thread, at the limit, OpenBot archives the oldest open thread that is finished, holds no
teammate request, has no live side session and waits for no answer, approval or browser takeover of
the user (`AgentTasks.#archiveOldestToFreeAPlace`, `AgentTasks.restore`, `waitsForUser` hook). Only when no thread qualifies
does the start or restore fail. At start and then each hour, the host also archives each such thread with no activity for 14 days
(`AgentTasks.archiveIdleThreads`, `IDLE_THREAD_ARCHIVE_MS`); a turn start, a turn end and a restore
count as activity, reading does not. Routine threads are not part of either. A message to a
running task waits in the task, or steers the turn when the agent's busy-message mode is "steer"
and the provider steers natively, as in the main chat. Stop interrupts the task turn; close moves
the task to "Closed" on the phone and to "Archived" on desktop and the web when no message of it waits, starts or runs, and reopen moves it back. Boot recovery registers the task threads and
starts queued tasks again. When a task's provider session ends, the next session gets a handoff of
that task's own transcript, as the main chat does; channel threads still get none.

A joined desktop, the web client and the mobile app reach the tasks of a server through the optional `agent-tasks-v1`
capability (`packages/contracts/src/team-protocol/agent-tasks-v1.ts`, host route
`src/main/team-api/route-agent-tasks.ts`). Its routes are `POST /v1/agent-tasks/{list,read,start,send,stop,close,reopen}`
with the ids in the body. A member who can send a message to the agent can use them; no role is
checked, and the member is the sender of a start and of a message. A hidden agent, or one that the
peer cannot see, answers 404. A start and a message carry text only, and "Run in new thread" stays local.
Files go through `agent-thread-files-v1`, below.
The host sends the task events (`agent-tasks-changed`, `agent-task-conversation`,
`agent-task-conversation-delta`) in their local shape, only to a peer with the capability, and not
for a hidden agent. The optional `agent-threads-v1` capability
(`packages/contracts/src/team-protocol/agent-threads-v1.ts`, host route
`src/main/team-api/route-agent-threads.ts`) adds `POST /v1/agent-threads/{rename,delete}` with the
agent and task ids in the body. They need the `chat` agent level; a hidden agent answers 404. A server
with only `agent-tasks-v1` shows threads with no rename or delete. The optional `agent-thread-reads-v1`
capability (`packages/contracts/src/team-protocol/agent-thread-reads-v1.ts`, host route
`routeAgentThreadReads` in `src/main/team-api/route-agent-threads.ts`) adds `POST /v1/agent-threads/{reads,read}`: the member's read
mark of each open side thread, and a move of one. The marks are rows of `projection_thread_reads`
under the side thread's own `threadId`, so the member's devices share them and no migration was
needed. A desktop marks the open thread read while its window has focus (`markTaskRead` over IPC, or
the route for a joined server); the phone marks it while the thread screen is in front, and shows a
dot on the agent's name for an open thread with unread agent messages. The desktop reads the marks
with `listTaskReads` (`agent:tasks:reads` over IPC, or the `reads` route for a joined server). It shows
a dot on the tab and the menu row of an idle thread with unread agent messages. The number on the
agent's sidebar row counts only the agent's chat. When only its open side threads have unread agent
messages, the row shows the same badge with no number (`unread` with count 0 from
`computeSidebarAgentStates`; the phone does the same with `useAgentListUnreadThreads`). Earlier the
number added the thread messages, so a routine that runs often raised a number that opening the chat
did not clear (#5973). A closed folder counts only the agents' chats. The Dynamic Island keeps the
chat-only count: it shows and opens a message of the agent's chat, and a side thread's messages are
not in it. "Mark all read" reads the agent's chat and each open side thread with unread agent
messages, such as a routine's thread (`agentUnreadReplies` in `conversation-context.tsx`). The desktop
reads the marks of an agent only after it reads that agent's thread list, so after a start an agent
that is not open shows no thread badge until a thread event arrives or the person opens it. The host sends no event when
a mark moves; a client reads the marks again when `agent-tasks-changed` arrives with a thread whose state, outcome or
last change moved (not for a progress line), or a screen that
shows them opens. The optional `agent-thread-files-v1` capability
(`packages/contracts/src/team-protocol/agent-thread-files-v1.ts`, host route `routeAgentThreadFiles` in
`src/main/team-api/route-agent-threads.ts`) adds `POST /v1/agent-threads/{start-with-files,send-with-files}`:
a start or a message with up to 10 attachment drafts that the member uploaded with `POST /v1/attachments`,
and text that can be empty. The answers are the frozen `agent-tasks-v1` task and receipt. The team client
uses these routes only for a message with files, so a message without files still works on an older host.
A joined desktop refuses files for a server without the capability with `error.backend.threadRemoteUnsupported`,
and the phone shows the plus in the thread composer only on a server that has it. The optional
`agent-thread-replies-v1` capability (`packages/contracts/src/team-protocol/agent-thread-replies-v1.ts`, host
route `routeAgentThreadReplies` in `src/main/team-api/route-agent-threads.ts`) adds
`POST /v1/agent-threads/send-reply`: a message to a side thread with `replyToMessageId`, text, and up to 10
attachment drafts. The answer is the frozen `agent-tasks-v1` receipt. The host keeps the reply on the delivery,
as for the main chat; the agent's prompt and the thread quote the message when the thread has it, and the host
does not refuse an id that the thread does not have. The team client and a joined desktop use this route only for
a reply. Desktop and the web show Reply on a side thread message only on this computer or on a server with the
capability; the phone does not reply in a thread. The optional
`agent-thread-branches-v1` capability (`packages/contracts/src/team-protocol/agent-thread-branches-v1.ts`, host
route `routeAgentThreadBranches` in `src/main/team-api/route-agent-threads.ts`) adds
`POST /v1/agent-threads/{branch,branches}`. `branch` takes `{agentId, taskId|null, messageId, requestId}`, needs
the `chat` agent level as a start does, and answers the frozen `agent-tasks-v1` task with its `branch` link. The
member is the reader of the copy. A source or message that is not there is 404; a running source or the open-thread
limit is 409. `branches` answers `{branches: [{taskId, sourceTaskId, sourceTitle, sourceMessageId, throughMessageId}]}`,
the links among the listed tasks. `sourceTitle` is null for the agent's own chat and for a deleted source; the
list can leave out an archived source, so the divider takes its title from the link. The `agent-tasks-v1` task and its events stay without the link: a joined desktop and
the web read `branches` after the task list and add the links, and read the list again when an event names a task
that they do not know. A server without the capability does not show "Branch from here", and a joined desktop
refuses a branch with `error.backend.branchRemoteUnsupported`. The phone does not branch. A thread read has the
newest 100 messages of the thread. The optional `agent-thread-pages-v1` capability
(`packages/contracts/src/team-protocol/agent-thread-pages-v1.ts`, host route `routeAgentThreadPages` in
`src/main/team-api/route-agent-threads.ts`) adds `POST /v1/agent-threads/read-older` with
`{agentId, taskId, beforeMessageId, limit}`. It answers `{conversation, hasOlder}`: the messages from before that message, oldest first, in the
frozen `agent-tasks-v1` conversation shape. The page has whole turns: the host adds turns until it has
`limit` (0 to 100) messages or the next turn does not fit, so it can have more or fewer than `limit`, and
never more than 100. A turn of more than 100 messages is split over pages. A limit of 0
asks only for `hasOlder`, and a message that the thread does not hold has none. The host makes a page smaller
until it fits one WebRTC frame. A thread tab on desktop and the web asks once after its read, and shows "Load older
messages" when the thread has more; a new conversation of the thread keeps the pages that it read
(`src/renderer/src/features/agent-tasks/agent-tasks-state.ts`). A server without the capability shows only the
newest messages. The Tasks rail page and the phone do not read older pages. The `agent-tasks-v1` list has at most
50 tasks, the open ones first, then the newest archived ones. The optional `agent-archived-threads-v1` capability
(protocol 10 only) (`packages/contracts/src/team-protocol/agent-archived-threads-v1.ts`, host route `routeAgentArchivedThreads` in
`src/main/team-api/route-agent-threads.ts`) adds `POST /v1/agent-threads/list-archived` with
`{agentId, before: {updatedAt, threadId} | null}`. It answers `{tasks, hasMore}`: up to 50 archived tasks after
`before`, in the order of the list (the latest `updatedAt` first, then `threadId`), in the frozen `agent-tasks-v1`
task shape, each with `state: "closed"` (#7204). `before: null` starts at the newest archived task. A member who can
read the side threads of an agent with `agent-tasks-v1` can list them; the host asks for no role, and a hidden agent, or
an agent that the peer cannot see, is not found (404). A host that grants it also grants `agent-tasks-v1`. When a list is full, the
"Archived" menu of the thread header on desktop and the web shows "Show older threads", which reads the next page;
the pages stay after the list, and a full list that drops an archived thread moves it to the pages
(`src/renderer/src/features/agent-tasks/agent-tasks-state.ts`). A server without the capability shows only the
archived tasks of the list. The Tasks rail page and the phone show only the archived tasks of the list. A server without either shows only
the main thread, and a task control there fails with `error.backend.taskRemoteUnsupported`. Prompts, approvals and warnings of a task turn show in the main chat. On desktop and the web, the
approval of a side thread turn also shows in that thread. A provider
error of a task turn goes to the task: `AgentTasks` stores the redacted text in the task's `error`
column, and the next turn of the task clears it. The thread shows it after a restart too.

On desktop and the web, a task opens as a thread in the chat header. The Tasks rail page
(`packages/ui/src/features/tasks/TasksPage.tsx`, `src/renderer/src/features/tasks/`) lists the tasks of all
agents of the active server and opens a task beside the list in `AgentThreadView`, the view of a thread tab.
The panel archives, restores and opens the task in the chat. A read there marks the thread read. A running
task that waits for an approval, a question or a browser takeover goes to Needs you; the chat answers a
question or takeover, so the panel links there. The Tasks page and the phone share the section and title
rules in `@openbot/team-client/agent-tasks`.
On the phone, the server drawer opens the Tasks screen (`apps/mobile/src/app/(app)/server-tasks.tsx`) when
the host serves the capability. A task opens as a full screen (`apps/mobile/src/app/(app)/task/[taskId].tsx`)
with the message list and header of the agent's chat, the task actions in place of the browser
button, and a composer without files. The task events write the cached task lists and conversations
(`apps/mobile/src/features/workspace/model/task-cache.ts`). The phone answers the questions of a task turn (`POST /v1/prompts/respond`, which finds the question
by its request on any thread); it does not show task attachments. The turn, question, approval and
takeover events of a task carry the task's thread, so the phone keeps them out of the activity row of
the agent's chat (`withoutTaskTurns`). The chat shows a row for each open task under the agent's activity
instead, as on desktop: a finished task stays with its result until the person closes it, and a tap
opens the task.

Shared writes: each task thread owns its own browser tabs and tab queue. Computer Use is an MCP
server that the provider starts, so OpenBot cannot queue its calls; each task session gets it as the
agent's chat does, and they can drive the screen at the same time (see above). Tasks share the
workspace, and OpenBot does not lock files; the `start_task` guidance warns the agent about this.

A provider, account or custom-agent change that a user or an agent asks for while a turn, a task or
a queued message waits is stored on the agent as `pendingRuntime`. The running work keeps its
sessions. While the change waits and a turn of the agent still runs, no chat, task or channel lane
starts a new turn (the `pending-runtime` drain hold, shown on a queued task as "Waiting for other work
of this agent to finish."), so a queued message cannot keep the old runtime busy. When the drain is
about to start the next message and no work has started, `AgentService` applies the queued runtime first (the `next-turn` move), then retires the provider
sessions of the chat and of each task thread, so each one gets a handoff on the new provider. A
queued change that fails on an idle agent, such as for a provider that is now off, is removed. A
joined server's client queues the same change on `agent-pending-runtime-v1` (see
[team-api.md](team-api.md)). An update that also changes other fields, a move to a backup model, a
request on the released agent route (its released protocol has no `pendingRuntime`), and the
automatic usage-limit, provider-error and endpoint moves still wait for idle work
(`error.agent.waitForTasksBeforeProviderChange` / `error.agent.waitBeforeProviderChange`). A model or
effort change on the released agent route keeps the queued change, because an older remote client
cannot see it. The channel threads of the agent
(`ChannelStore.contextThreadsForAgent`) are retired too, and their work steps are saved. A channel
turn also carries its own self-contained context packet. The instance transfer file keeps `taskLimit`, and its server
preferences keep the host turn limits.

## Deleted chat messages

`AgentService.deleteConversationMessage` (`src/backend/agent/message-deletion.ts`) deletes one shown
message from an agent's own chat or, with `taskId`, from a side thread. Without `deleteAny`, a person
can delete only a user message that they sent: its `senderMember.id` is their member id, or it has no
`senderMember` for the user of this computer. A message of the running turn, a streaming message and
a queued, starting or running delivery are `busy`.

The delete removes the mailbox copy first (`MailboxStore.deleteShownMessage`): a person's message loses
its delivery to the agent, and the message, its reactions, idempotency keys and unused files go when no
other delivery remains. A teammate's and a routine's message stay in the mailbox for the other chat and
the run. Then one `conversation.message-deleted` event removes the projection row and adds a row to
`projection_deleted_thread_messages` (migration 55). Each read mark on the message moves to the message
before it. Earlier events of the thread lose the message (`scrubDeletedMessageEvents`), so the event
log and a replay keep no copy of its text. The record keeps the message out of each later write,
provider history import, mailbox sync, replay and live publish. The record goes with its thread. The
provider session, the thread summary text, the event `detail` and usage records are not changed.

## Agent communication policy

The shared developer instructions keep routine teammate exchanges internal by default. Agents
should start or resume work without narrating setup, context loading, discovery, or readiness.
Progress updates focus on meaningful outcomes, completed work, material changes, blockers, failures,
and required user input or approval. Delegated work still needs an explicit reply to the requesting
teammate; acknowledgements must not become loops. Relevant findings belong in the task result, and
the user can ask for a detailed coordination report.

An agent does not refuse a task, or say that it has no access to a service, before it tries each
path. When the task is outside its profile, or names a service that a teammate may own, it calls
`openbot.list_agents` first and delegates to a teammate whose name, title or description covers
the work. In a channel task it delegates only to a channel member. MCP servers are host-global, so
a specialist teammate differs only by its profile, skills and memories. Otherwise the agent uses its
connected MCP servers, its skills, the embedded browser and Computer Use.

A sign-in page does not stop it: it calls `openbot_browser.request_takeover`. The request shows in
the agent's conversation, and in the dynamic island when the agent's notifications are on, also for
delegated work. A routine run reports the sign-in instead, because nobody may answer; a requester in
a routine run says so in the delegated message. The tool returns only after the user answers, which
can take minutes. The end of the turn cancels the request, so the agent keeps waiting for the result,
also when the provider returns control while the call runs. In the smoke runs, Codex `exec` did this
about every 30 seconds. After an error or a cancel, the agent does not point to a takeover window.
When the agent reaches a service in the browser and the plugin for it is not in its tools, the answer
ends with a fixed sentence: install the plugin in Marketplace, on the Apps tab, or enable it in MCP
servers. The sentence names both actions because `read_agent` and the agent's tools show only enabled
servers, so an agent cannot tell a disabled plugin from a missing one.

When the user asks for it, an agent adds, changes, turns on or off, tests and removes MCP servers with
the MCP server tools (`src/backend/agent/mcp-tools.ts`, issue #2673). Each change waits for the
approval of `AttentionRegistry.awaitToolApproval`, which states that every agent on the server gets
the tools. Full access answers it, as for other built-in tool approvals. `save_mcp_server` connects
before it saves (`inspectMcpServer`, the silent Test): a server that does not answer is not saved; a
server that needs an OAuth sign-in or a key is saved. `save_mcp_server` takes the headers of an http
server that the user gave in the conversation, such as `Authorization: Bearer <token>`: each one sets or
replaces the header of that name, and an empty value removes it. OpenBot registers the value of each
header with a secret name before it parses the call, so logs mask it, and a failure masks every new
value. A key value needs the same source as `save_api_key`: never an external chat, in a channel only a
key that the local user wrote in the request of the task, and elsewhere only a person's message. The
approval names the headers that change. The tools never take an environment value and
never return a header or environment value, and show an address without its query. An agent saves an
address as the user gave it, query included, because some servers take the key only there (#16362).
The user can also enter a key with Edit on the server's page in Marketplace, Apps. An edit keeps the row's other headers
and environment, and an edit that would send them to another transport, origin, command, arguments or
folder is refused; headers that the same edit replaces do not count. The approval masks known secrets in the command line and names
the folder a stdio server starts in. A sign-in shows an `mcp-sign-in:<id>` card in
the conversation. Its Sign in opens the row's page in Marketplace, Apps, and starts the row's normal sign-in,
so a joined server signs in through its relay (`sign-in-relay-v1`). A host without the relay shows no
Sign in on the card. Continue sends a message that tells the agent
to test again. A saved change reaches the agents from their next turn.

The finish check can also run when an agent reports a block or asks the user to sign in
without using a tool. The check compares the request with the work, the answer and the
agent's current instruction file. It uses the same file limit and secret masking as the agent.
After an instruction change, the check decides whether a promised action is due now or
describes the new rule for future requests. It also checks a reply that gives a result and
then says what the agent will do, unless the agent clearly names an immediate step. It can
return a specific next step if a permitted method or an independent part of the task remains.
A report of a block alone cannot authorize an action or start a retry.

When its own tools fail, the agent checks its teammates. When a teammate reports that it is blocked
or waits for the user, the requester does not repeat that work or send the same request again; it
gives the user the blocker and the unblock action. A blocked task reply adds a fourth line,
`Unblock:`, after Status, Result and Evidence. The delivery text of that reply
(`src/backend/agent/delivery-content.ts`) repeats the report rules, because the requester reads it
at the moment it answers. An earlier failure does not stop the agent from asking that teammate for
a new request. It never sends a task back to the teammate that gave it. The answer that gives a
delegated result starts with the teammate's name, and the agent does not say that a service was
checked unless a tool result or a reply shows it. When nothing works, the agent says what was tried
and the one action that unblocks it; for a service with a plugin, that action is to install or
enable the plugin. It can offer to create a specialist teammate, but it creates one only after the user agrees.

An agent that delegates work can follow and stop it. `openbot.list_agents` reports each agent's
description to 300 characters (`read_agent` returns all of it), its
`status` (a starting delivery and a context compaction count as `working`), `queuedMessages`
(channel work excluded), `turnStartedAt`, `waitingFor`, and `lastActivityAt`. A turn that waits for
a person's approval, answer or browser takeover stays open, so its agent stays `working`;
`waitingFor` names what a turn of the agent waits for, from `AttentionRegistry.waitsFor`. Another
turn of the agent, such as a channel turn, can still work. A detached question holds no turn, so it
does not count. `turnStartedAt` and `lastActivityAt` come from the provider
notifications that `TurnLifecycle` sees; they are in memory only, so after a restart
`lastActivityAt` falls back to the newest message for the agent. OpenBot does not record which
files a turn changed. `openbot.interrupt_agent` (`src/backend/agent/agent-interrupt-tool.ts`)
refuses the caller itself, a channel turn, and a turn that any delivery other than the caller's
started, so an agent cannot stop work from the user, a routine, or another agent. It cancels the
caller's queued requests to the target before it sends `turn/interrupt`, because the interrupted
turn drains the queue as it completes. It keeps the caller's answers, because the target can hold
them (see below). Then it queues a notice from the caller with `expectsReply` false. The notice
starts one short turn on an idle target, so the provider thread records why the work stopped.

An answer to a request that went to two or more teammates waits in the requester's queue while
another teammate's copy of that request is queued, starting or running (`MailboxStore.nextQueued`).
When the last copy ends, the waiting answers start in one turn, and the prompt names each teammate
whose copy ended with no answer. A message from the person does not wait: it starts at once and
takes the answers that are already in. Each end of a copy schedules a drain for the requester.

Nothing else wakes the requester, so a turn of teammate results that ends with no answer and no
step stopped the whole team (#7225). Codex ends such a turn as completed. `TurnLifecycle` fails it
with the `empty_answer` cause, as an ACP turn with no answer fails, unless the turn wants no answer
(a quiet teammate update or routine run), compacted, showed a plan, continues a plan, or was stopped
by the user. A turn whose results each come after an answer of the same teammate to the same
request that an earlier finished turn already took (`MailboxStore.answersHandledRequest`) also ends
quietly, with the same or new text (#13130, #13746): the requester already had a result to act on,
and an empty turn means that it has nothing to add, as OpenClaw and Hermes Agent treat an empty turn
for a sub-agent result. The later answer stays in the chat. A turn whose results restart recovery each gave again after a restart
(`restartedResult`, #12039) ends quietly too (#14330) when each result was `running` in a provider turn
before the restart (`restartedTurnId`): the requester can have taken them in that turn, and the turn note tells it
to check its earlier work. A result that was only `starting`, also a steer that the provider did not confirm, keeps the retry and
the error. An OpenBot note for a failed request does
not count as an earlier answer, so the first real result after it still fails as above. The error waits for the end
of the turn, also with no backup model. A backup model then runs the turn again, as for a provider
error. With no backup, a turn that only teammate results started runs once more on the same model.
A thread turn does the same: a backup model runs it again, and with no backup it runs once more on
the same model (#8503, #8406). So
does the turn of an external chat conversation, such as WhatsApp (#8573).
`MessagingThreads` keeps the conversation's status post while the turn's messages wait in the queue,
so the conversation gets no "Stopped." before the answer. A channel task's empty turn runs once more
in its session too, from any sender, also a person: the channel keeps the task's assignment
(`ChannelService.keepForRetry`), as `requeueForLimit` keeps it for a backup, but with no limit rule,
so a routine set to skip at a limit keeps its run. Only a turn of one request runs again this way.
When a backup model would take the turn in the agent's own chat, the run again is on that backup.
Before, the task stopped until the person clicked Continue (#11425). The turn did no step, so it
repeats nothing. A second empty run, or an empty turn from the person outside a channel, shows the
error. A Codex channel task shows `error.provider.channelNoAnswer`, which names Continue and Reassign
on its card.
A turn that a failed sign-in, a rate limit, a payment error (`billing`, such as a spending limit), a
provider that does not answer, a dropped connection or a timeout ended after work started continues
on the backup model, with the work steps of the turn, as after a usage limit, when the agent is set
to switch without asking (#8406, #14512, #22000).
A timeout before the turn starts does the same for a message in the agent's own chat or in a task: a
provider that does not answer a session or model setting (`TimeoutError`, such as
`error.provider.acpSettingsTimedOut`) or a new session that does not open
(`ProviderSessionOpenTimedOutError` for ACP `session/new`, or Codex `thread/start`). An ACP agent
that writes nothing while a session opens, also for `session/load` or `session/resume`, ends with a
`TimeoutError` (`error.provider.acpUnresponsive`) and moves too. An ACP `session/load` or
`session/resume` that is slow while the agent still writes, a Pi or Claude `RequestTimeoutError`,
and a channel or external chat message still fail as before. `DrainScheduler` holds that
model as a provider error (`UsageLimitGate.failed`), puts the message back in the queue, and the
next ready backup runs it. Before, the message failed and the agent stayed on the model that did not
answer, so each new message failed too. With no ready backup, the message fails with the error as
before (#32557).
A failed sign-in (`authentication`) holds the whole provider account, not only the model that failed,
when one sign-in covers the account (a provider with `ProviderAccounts.support`: ChatGPT, Claude,
Grok, Antigravity and Cursor). `UsageLimitGate.isFailed` is then true for each model of that account
while a refused hold of the account lasts. Pi, OpenCode and other providers that can use a different
key for each model keep the hold on the one model. `TurnLifecycle` records the hold when the error comes, before the end of the turn picks a backup,
so no backup model on the refused account runs, and a backup on another provider or account takes over.
A completed turn on that account, or a new sign-in (`credentialChanged`), ends the hold (#19025).

A task report of the agent's own task (`senderTaskId`, sent by the agent to itself) can also end with
no text and no step (#19076). The task tab and the report row in the main chat already show the
result, so the turn completes quietly, with no error, no toast and no new row, as Hermes Agent ends an
empty turn for a background completion. This applies to the empty completion and to an `empty_answer`
error from the provider. A report that teammates wait for (its message has held requests or
requesters) keeps the error, so `endedTaskReportNote` still tells them.

Codex can also write its last words as narration (a `msg_` commentary item) and then send an empty
answer (#8837). Codex takes that narration as the turn's result, so `TurnLifecycle` makes the
narration after the turn's last tool step the answer, and removes the empty rows. Outside a channel,
this applies whether the turn did a step or not. In a channel, it applies only to a turn that did no
step (#19226): text after `channel_result` is a step there, and a turn with no step has not posted a
result. A turn that did a step and wrote no such narration ends as before: its output can be a file
or an image, or teammates or subagents still work for it. A teammate's such turn sends the note of
its work (#8214). Voice on the desktop does not read the answer again when it read that narration as
a progress update.
`scripts/codex-empty-lead-turn-e2e.ts` checks these paths.

A message to an agent that runs a turn follows the busy-message mode: "steer" takes it into the
running turn, "queue" starts it after the turn. The default is "steer" (`DEFAULT_BUSY_MESSAGE_MODE`).
A user message does not steer into a turn that runs a request from another agent: it waits with the
`steer-failed` mark and runs as its own turn, because the agent can answer only the other agent and
end the turn (#20454). A manual Steer on the queued message still takes it into that turn.
Server Settings > Agents changes the app default, and each agent can set its own mode. The preference file
exists only after the user changes the setting, so a stored "queue" stays "queue". A remote client
reads the host's default from `agent-host-settings-v1`, so a host on an older version keeps its
"queue" default. A provider that cannot steer natively (an ACP agent with no steer request of its
own) queues the message in both modes. OpenCode steers through its `_session/steering` ACP extension
(`steerAcpSession` in `src/backend/acp-session-steering.ts`). Only OpenCode 2.3.0 and later have it,
and the copy that OpenBot installs can be older (2.3.0-2.3.2 are blocked, #13640). So the `opencode`
descriptor has `steer: "reported"`: the catalog keeps the `steersTurns` of the `model/list` answer on
each OpenCode model, and `agentSteersTurns` reads it for the whole OpenCode process. An OpenCode
without the extension shows the agent settings warning and "Send now", and its messages wait in the
queue (#14488). `scripts/opencode-steer-e2e.ts` checks both. OpenCode answers `injected` also when
its session went idle after its busy check, and it then keeps the steer for later instead of reading
it. So the ACP client counts a steer as read only when the agent writes, thinks or calls a tool
after the steer was accepted. A steer that the turn did not read, or that was still in flight when
the prompt ended, is listed in `unreadSteers` of `turn/completed` (not after a stop). The turn end
puts those deliveries back in the queue with `restoreUnsteered`, so they run in the next turn and
the sender gets no "blocked" note (#15062). A channel steer sends a channel message id, not a
delivery id, so this does not cover it. OpenCode can still give its kept copy to a later prompt, as
it does after a manual resend; over ACP, OpenBot cannot take that copy back. `scripts/opencode-late-steer-e2e.ts` checks both orders
of the race and that a read steer does not run again. Antigravity and Devin steer with
a second `session/prompt` (`AcpFlavor.steerByPromptSince` for Antigravity 1.5.0 and later,
`steerByPromptCapability` for a Devin CLI that reports `cognition.ai/midTurnPrompts`, because Devin
reports the version "0.0.0-dev"). While an approval or a question is open, the message waits in the
queue, because a new prompt would close it. Devin answers each prompt of the run with the same usage,
so `AcpFlavor.promptRun` reports it once. A steer that comes before the first update of the running
prompt waits for that update, or for the turn end or a stop, up to `ACP_STEER_FIRST_UPDATE_WAIT_MS`
(10 s). A teammate message and a channel post wait for the steer result, so the limit is short. After
the limit, the message waits in the queue. Before, it failed at once and the message waited for the end
of the whole turn. `scripts/antigravity-steer-e2e.ts` and
`scripts/devin-steer-e2e.ts` check these paths.

For Gemini with Antigravity CLI 1.6.0 or later, the host loads the OpenBot command hook with
`--add-dir` from `resources/agent-runtime/antigravity`. The `PreToolUse` hook for `run_command` sets
only `WaitMsBeforeAsync` to 1000. This lets Antigravity return control after one second while the
command runs. The command, approval policy, daemon flag and user settings stay the same. An older
CLI or a host without the hook uses the normal CLI wait.

When a person sends a message, OpenBot tells Gemini how many commands still run.
Gemini can answer before the commands end. If a command still runs, a `usage_update` can end
the reply to that message. Other progress notes stay in the work steps. This shows a short reply
as a separate message without exposing partial text.
The turn stays open for the remaining results. A daemon does not keep the turn open.

Antigravity can end its prompt while a command that it moved to the background still runs
(`AcpFlavor.wakesAfterPromptEnds`), and OpenBot keeps the turn open. When the command ends, a current
CLI reports it and replies by itself, with no prompt open. That reply is the rest of the turn: it ends
`ACP_OWN_REPLY_SETTLE_MS` (3 s) after its `usage_update`, or after `ACP_OWN_REPLY_QUIET_MS` (2 minutes)
with no update. Only a command step can stay open: when the reply starts a new background command,
the turn waits for that command in the same way.
OpenBot sends the background wake prompt only when the session changed and no update came within
`ACP_OWN_REPLY_WAIT_MS` (30 s), as an older CLI needs, or when the CLI reported the command end but did
not reply within `ACP_OWN_REPLY_QUIET_MS`. Before, it always sent the prompt, and the CLI answered it
again, so the chat showed the same answer twice in one message (#16149).
`scripts/antigravity-steer-e2e.ts` checks a CLI that replies, a silent CLI, and a reply that starts a
new command.

A message that comes while a turn starts, before the provider gave the turn id, cannot steer yet and
stays in the queue. When the mode is "steer" and a delivery of the same lane is starting,
`AgentService` keeps its delivery id (`#steersAfterTurnStart`) and steers it at `turn-started` of the
same thread if it is still queued. Before, it ran only after the whole turn. A message to an idle
agent with a held queue is not kept, so it does not join the next turn. A Stop of a chat or task turn
that fails or that does not stop the turn records the turn in `#failedStops`. The steers that follow
then join the running turn. The stop mark stays, so a late interrupted end still counts as a stop.
`scripts/steer-before-turn-id-e2e.ts` checks both.

The provider can finish a turn while OpenBot still saves the start of that turn. In this case,
the turn completion handler sets the delivery status. The queue marks a delivery as interrupted
only if that handler has finished and the delivery is still running on the same turn.

A custom agent (`acp`) uses the same extension (#4977). Its descriptor has `steer: "reported"`: each
agent process reports at `initialize` whether it steers, so the provider alone does not tell.
`AcpAgentClient` adds `steersTurns` to its `model/list` answer, `CustomAcpAgentsClient` puts it on
each model of that agent, and the catalog keeps it as `AgentModelOption.steersTurns`.
`agentSteersTurns(runtime, models)` reads it for any listed model of the same custom agent, so a
saved model that the list no longer has, or that model visibility hides, still counts: the host gates
(`#steerWhenBusy`, `QueueControls.steer`) and the composer, the queue and the agent settings use it.
A custom agent that does not steer keeps "Send now", and a steer stays in the queue with the reason.
A remote client reads the steering models from `model-steering-v1`, because the released model list
does not carry the flag. The route leaves out a model that the server's model picker hides.
A host before it does not advertise the capability, so the client keeps "Send now" and the host queues the message. `scripts/custom-agent-steer-e2e.ts` checks the catalog,
a steer, a `promptRequired` answer and an agent without the extension.

A steered message joins work that the model already does, and a model that gets it as plain user
text can drop that work. `QueueControls.steer` therefore puts the `<openbot_steer>` block
(`steerNote` in `src/backend/agent/developer-instructions.ts`) in front of a message from the person
or a teammate: the message adds to the current work, a question gets a short answer first, a
correction applies from this point, and the unfinished work continues unless the message stops it.
The block is a text item of its own, as the turn context blocks are, so the history readers remove
it and the chat shows only the sender's text. Claude Code and Grok Build tell their model the same
with a note of their own, so `steerNoteFor` gives them no block; Grok also reads only the first text
block of a steer. Claude Code shows a steer to its model next to the result of the running tool. With
the header and rules of a teammate prompt, Claude Haiku took a steered teammate message for text in
the tool result and ignored it. For Claude, `QueueControls.steer` therefore sets `steerFramedAsUser`,
and `deliveryPromptInput` sends a teammate message as plain words (`userFramedTeammateText`): the
sender, the text, and the `send_message` reply rule for a request. A message that needs no answer also
gets the `routine_no_update` rule when each other delivery of the running turn is a quiet teammate
delivery, so the tool can end that turn quiet. Without that tool, a turn that ends with no text gets a
Claude Code prompt for visible output, and the agent writes a filler line. In a request, routine or
external chat turn the rule is left out: there the turn's answer is still due. The steer's uuid is the delivery
ID, so the history import finds the delivery without `teammatePrompts`. A routine run gets no block. A slash command from the person gets none, as at the
start of a turn, so the command stays at the start of the input. `scripts/pi-steer-e2e.ts` checks the
block.

Codex accepts `turn/steer` during a command but can wait until the tool returns to read the message.
In code mode, the instructions tell Codex to wait for a long command in one cell. If
`tools.exec_command` or a terminal write returns a session ID, the cell can call
`tools.write_stdin` with that ID, no input and `yield_time_ms: 2e9`. The command continues
in the same terminal. This sends the input once and needs no model request between calls.

Outside code mode, Codex can call `openbot.wait_for_command` through `openbot.tool_call` in the
same response as one or more `exec_command` calls. It sets `new_commands` to the number of commands
in that response. The CLI can return the terminal IDs after its native wait ends. The OpenBot tool
stays open, so the CLI does not need another model request to wait for the results. After a
message, Codex can resume with one `session_id` or up to 64 `session_ids`. This tool is in the
Codex catalog only. It needs no change to the tools of a saved session.

On Codex CLI 0.178.0 or later, OpenBot matches the count to new terminal sessions in the same
thread, turn and model response. It excludes earlier background jobs. The tool can arrive before
the command start events. OpenBot allows three seconds for those events. If it cannot match the
count, it returns `check_output`. This also lets Codex see a command that failed to start.

`CodexAppServerClient` tracks `commandExecution` items by thread, turn and process ID. A wait returns
`message` when Codex accepts a steer, including one that it has yet to read when the wait starts.
Codex can answer and wait again. OpenBot keeps the results of commands that finish first.
When all selected commands finish, the tool returns the exit code and redacted output of each
command in the requested order. Each result in a set has a session ID and its original call ID.
If a result is missing, `check_output` tells Codex to use `write_stdin` for that session only.
The commands share a limit of 32,000 output characters.
For long output, the tool returns the start and end and sets `truncated`.

After the commands start, the OpenBot wait has no timer. It makes no periodic model requests and
adds no step to the command trace. Stop, the end of the turn, or a provider disconnect cancels
the pending tool request.

Codex CLI 0.178.0 and 0.179.0 limit the initial `exec_command` wait and a `write_stdin` call
[with input](https://github.com/openai/codex/blob/rust-v0.179.0/codex-rs/core/src/unified_exec/process_manager.rs#L1134-L1143)
to [30 seconds](https://github.com/openai/codex/blob/rust-v0.179.0/codex-rs/core/src/unified_exec/mod.rs#L63-L70).
Codex handles command execution, permissions and input. For OpenBot threads
on Codex CLI 0.178.0 or later, the maximum empty `write_stdin` wait and the default code mode `exec` wait
are 2,147,483,647 ms. An explicit shorter wait still works. The settings specify when a tool
returns control to the model. They do not limit how long the shell process can run. A model
that calls a native tool alone can still get a session ID and make another request.

After an hour without activity in a tool, OpenBot checks with Codex before it ends a quiet
command. The limit for a persistent turn is 25 hours. For a command that still has its initial
wait, the live terminal must match the item and process IDs. If Codex already got a session ID,
OpenBot also checks for an active terminal or code cell wait in this turn. A match starts a new
inactivity period. A background command alone does not keep a stalled turn open. These checks
make no model request.

Codex code mode can read the message and return a running cell to the model. OpenBot lets the CLI
do this first. If a person's message stays unread for one second during a native `exec_command`
or `write_stdin` wait, OpenBot checks the terminals with `thread/backgroundTerminals/list`. On Codex
CLI 0.178.0 or later, the item ID and process ID must match for each active command in the wait.
If all commands have returned control to Codex, OpenBot also checks for a pending
`write_stdin` call. An independent terminal alone does not cause an interruption.
Other tools, an open request, a running subagent, a reply in progress or a missing match keep
the normal delivery path.

When the checks pass, OpenBot interrupts the provider wait and starts a turn on the same Codex thread
with the unread messages and the original terminal IDs. The processes keep running. OpenBot keeps
output from before the interruption. If several terminals already returned control to Codex, only
Codex knows which ones it selected with `write_stdin`. OpenBot asks it to wait for those IDs only.
The client maps provider events to the same OpenBot turn and sends later messages and Stop to the
new provider turn. It sets `rootTurnId` to the first turn ID. After a restart, OpenBot uses the
latest result for that ID and puts the replies in the original turn. It uses the time of the
last saved message in each page to keep new replies in order. If Codex read the update during
the interrupt, OpenBot keeps its delivery ID and sends only the command note. A provider
change counts the whole sequence as one turn and keeps the work steps in order.
Stop targets the foreground commands and the sessions selected for a wait.
It leaves independent background terminals alone.

In code mode, one cell can return control while it still waits for a shell command. A later cell
can then start another command. The terminal list alone does not identify a cell that still waits.
For an unread message, Stop or the inactivity check, OpenBot can read the last 512 KiB of the local
Codex session file. It uses the path from `thread/read` only for the same thread under the Codex
sessions folder. It skips incomplete JSON lines and invalid wait arguments. It checks the turn ID
in the start event or, for a long turn, the last usage record.
The item and process IDs must match `thread/backgroundTerminals/list`. For a direct `write_stdin`
wait, OpenBot checks the session ID of a pending call in the current turn. It does not send the
input again. For a running cell, it reads the JavaScript syntax without running the code.
It matches a unique literal command or a literal session ID in `tools.write_stdin`. At the inactivity limit,
the cell must also have a pending `wait` call. Stop skips a terminal if it cannot confirm
the match within one second.

`bun run test:codex-command-steer` uses the installed CLI with a local model endpoint. It checks
both native waits, message order, output before and after the message, code mode, Stop and the next
short command. It also checks two commands that finish in reverse order, a command that ends during
the first second, a command that starts during another wait, two long outputs, a second message,
and Stop with two active code cells and a separate background command. The test advances the host
clock by 61 minutes during a direct terminal wait. It checks that both commands stay alive and
that Stop ends only the command that Codex is waiting on.

`bun scripts/stuck-running-deliveries-e2e.ts` checks a restart after a Codex command received an
update. It checks completed and failed turns, a message read during the interrupt, a partial session
record and invalid wait arguments.

Use `bun run test:codex-command-steer --long-wait` for two 65-second waits. One ends when the
last command from the first response finishes. The other ends when a message arrives while one
command still runs. The test checks the number of model requests and both results in each case.
Use `bun run test:codex-command-steer --native-wait` to send a message and use Stop during
a native terminal wait in code mode. A second cell waits more than five minutes for a result.
The `--long-wait` check also sends terminal input in a code cell. It checks that the terminal
gets the input once and that the wait continues past 30 seconds with no new model request.
The checks use a local model endpoint.

Claude Code holds a steer with no priority (it reads it as `"next"`) until the running tool call ends.
Before a user steer, `ClaudeAgentClient` asks the SDK to move the main thread's foreground subagents
and Bash commands to the background with `backgroundTasks(toolUseId)`. It waits at most 5 s
(`CLAUDE_STEER_BACKGROUND_WAIT_MS`). The steers of one session go one at a time (`steers`), so they
reach Claude in order. A task keeps running after its tool call returns. Claude can answer the
message at its next step and gets the task result later. For Bash, a separate `<openbot_steer>` block
asks Claude to wait for the completion notice after it replies. This helps prevent a second run
when the command has no output yet. Slash commands keep their original first text block.

Claude can start a Bash command several seconds before it registers the task. If the steer comes
first, the client sends the message and marks that tool call with `moveOnStart`. When Claude sends
`task_started` for the same foreground command, the client asks it to move the command if the turn
is still active and no request waits for the person. A short command can finish before registration.
If the SDK refuses the move or does not respond in time, the client still sends the steer.
Claude reads it when the tool call returns. If the turn ended during the wait, the steer fails as a steer to a changed
turn, and the queue runs it as a turn of its own. While a tool call runs, OpenBot never sends a steer
with `priority: "now"`: Claude Code then stops the running tools and gives each one its refusal text
("The user doesn't want to take this action right now. STOP what you are doing..."), and the agent read
that as an order from the person to drop its task (#25605). While no tool call runs and Claude thinks
or writes a tool call (`modelStep`, from the stream events), the steer goes with `priority: "now"`:
Claude Code stops only the model step (`aborted_streaming`), gives no refusal text, and starts the
request again with the steer. The aborted result does not list the steer's uuid (`untakenSteerIds`),
so the client keeps the OpenBot turn open, and the result of the steer's turn completes it. Before,
the steer waited until the step and the tool that it started were done (#23815). While Claude writes a
visible reply, the client holds the steer (`heldSteers`), so the reply is not cut. It sends the steer
with `priority: "now"` when Claude starts a thinking block or a tool call after the text, and with no
priority when the step ends. A reply that continues after the output limit stays protected until its
text continues or it starts a tool call. When the person stops the turn, the client drops a held steer,
as it does with an unread steer, so Claude does not start a new turn after the stop. While a question, an elicitation, a write approval, or a browser
sign-in or secret card (`request_takeover`, `submit_secret`) waits for the person (`personRequests`),
the client moves nothing: the open card stays the one that Claude waits for, and the steer arrives
after the answer (#15776). A message from another agent or a routine that the busy-message mode steers
moves nothing either (`waitsForRunningTools`, #15730). It waits until the running tool call ends.
`scripts/claude-steer-now-e2e.ts` checks the subagent move with a stand-in CLI. The Bash cases cover a
steer after registration (`--held=bash`), before registration (`--held=bash-early`), and a refused
move (`--held=bash-refused`). The `--held=takeover` case checks that a sign-in card stays open.
The `--held=thinking` and `--held=reply` cases check a steer during a model step.
`scripts/question-steer-order-e2e.ts` checks the order during a question.
`scripts/steer-framing-bench.ts` measures the real CLIs.

A message from another agent follows the recipient's busy-message mode, as a message from the person
does: a request, an answer, a requested result, or a notice. When the mode is "steer", the provider
steers natively and the recipient runs a chat turn, `send_message` and the result relay take the
message into that turn (`AgentService.#steerAgentMessage`). A request that joins a running turn keeps
its result separate from the answer to the person: the request text tells the recipient to send the
result with `send_message`. The turn's answer is for the person or another request, so the turn end
never relays it for a steered request, and sends no "no reply" note: Claude can still answer a late
steer in a turn of its own (`moveSteerToTurn`). Until a result or a `command_lifecycle` start lists a steer's uuid, `ClaudeAgentClient` keeps it in
`unreadSteers`. A turn that ends with one waits for Claude's own turn (`awaitOwnTurn`), so the idle
limit does not close the thread before Claude answers it (#16361). A result that lists no uuids, or a
stop, clears the list. When the thread closes with a steer that is still unread, `restoreUnsteered` puts
the message back in the queue: through `unreadSteers` of `turn/completed` when the closing turn holds the
steer, so the failed turn does not mark it failed, otherwise through `openbot/unread-steers`.
`scripts/claude-steer-idle-release-e2e.ts` checks both paths. When the turn ends as interrupted before a reply (a
stop, or an exit of the provider process), the sender gets an OpenBot note (`MailboxStore.answerFailedRequest`), and does not wait for a result that
never comes. Routine runs, channel work and messages from Slack, Telegram or
WhatsApp do not steer automatically: each starts a turn of its own. A question back (a reply that
expects a reply) asks for no `send_message` reply, so it stays queued and its own turn's answer goes
back. Channel and messaging work, and each answer to a request that went to two or more teammates, stay queued
(`MailboxStore.joinsRunningTurn`), so those answers still start together. An answer to a thread (a
branched chat, a side thread or a task) steers the running turn of that thread, not of the main chat
(`AgentService.#runningTask`). A message from an agent that
cannot steer gets no fallback reason on its row. A message from an agent also stays queued while a
turn that only the person's messages started runs, and starts as a turn of its own after it: the tools
that only a person's message can start check each message of the turn, and a message from an agent
in the person's turn would make them refuse the person's own request (#11165).
The person can steer any queued answer into the running turn from the waiting block on desktop, the
web and mobile; it has no other queue action. That is the person's choice, so it can take one answer
of a group before the others.

This policy lives in `src/backend/agent/developer-instructions.ts` and is supplied on both thread
start and resume. Codex receives `developerInstructions`; Claude and Pi append them to the system
prompt; Grok and the other ACP agents receive them as a tagged instruction block in normal turn
input; Muse puts them first in the turn input. ACP and Muse send them only when the session lacks
them: on the first turn of a new or reopened session, after a change, after a compaction or a failed
turn, and, for an ACP agent that reports no context size, every 10 turns. There is no model-specific
verbosity setting or response filter. Delivery is tested, but compliance depends on the provider,
model, and existing conversation context; Grok's input block is not a dedicated system message.
Restarting the app reapplies the current policy without deleting conversation history. The policy
does not hide mailbox records, tool activity, approvals, or failures in desktop or mobile clients.

### Model evaluation scenarios

Run these scenarios in an isolated test profile with two agents, separately for Codex, Claude, and
Grok. Record provider/model versions, prompts, and observed responses. Repeat collaboration after
an app restart using the same conversation, including one with earlier verbose coordination.
These are manual model evaluations, separate from the fake-provider lifecycle regression tests.

| Scenario | Expected behavior |
| --- | --- |
| On a new conversation, ask an agent to research a topic with one teammate. | Work begins without a setup, discovery, or readiness monologue. |
| Exchange routine scope clarifications and acknowledgements during that task. | No user-facing message-by-message recap or acknowledgement loop. |
| Have the teammate finish its research and send findings back. | The requesting agent receives the result; the user receives a concise useful synthesis. |
| Have the teammate report a failed step, a blocker, or a finding that changes the recommendation. | The user sees the consequence and any required decision. |
| Include a step that requires approval or clarification. | The existing approval/question flow remains visible and the agent waits for the answer. |
| Restart the app, then ask the agent to continue the same task. | Work continues with the same policy and no context-loading recap. |
| Ask explicitly for a detailed account of teammate coordination. | The agent provides the requested detail. |
| Make a teammate whose description owns Notion, then ask a general agent about a Notion page. | The general agent delegates to the Notion teammate. Its answer starts with the teammate's name. |
| Ask the same question with no Notion plugin installed. | The Notion teammate opens Notion in the browser and requests a takeover for sign-in. When sign-in fails, the answer says what was tried and to install the Notion plugin. |

## Prompt-driven agent profiles

Users create and edit agent profiles by asking an agent in the normal desktop or mobile
conversation. `openbot.create_agent` creates a persistent teammate with instructions and a first
task; `openbot.update_profile` changes an existing agent's name, title, instructions, generated
or custom avatar, provider, model, reasoning effort, account, backup models, access, Computer Use, or notifications. `avatarPath` accepts a local PNG, JPEG, or WebP file up to 512 KB, with relative
paths resolved from the calling agent’s workspace. The agent uses its available tools to resize or
compress a copy when needed. OpenBot validates the prepared file before profile changes and copies
it into managed avatar storage. Generated avatar settings remove the custom image. Both run through
the existing agent service and validate arguments before changing state.
`openbot.create_agent` also accepts an optional `provider`, `model` and `reasoningEffort`. The
read-only `openbot.list_models` returns the models of each provider that the model picker shows, with
their reasoning efforts and the default model for a request that names only a provider. With no
`query`, a provider lists its default model, the models that local agents use as their model or as a
backup model, then its first catalog models up to 8 models in total; `omittedModels` counts the
others. A `query` searches all models by the words of their id or name and returns 20 at
most. `create_agent` and `update_profile` still accept each catalog model, and an unknown model
error names the same short list. A provider
that can hold more than one account also lists its accounts, with the provider's own sign-in
(`default`) first: the id, the name the user gave it (or null), and the state. It never lists the
account email, credentials or account folders. `update_profile` takes the
agent's `providerAccountId` and its `backupModels` (`automatic` and an `order` of provider, model,
account and an optional reasoning effort), the same choices that the settings page offers. OpenBot checks each backup model and
account against the lists before it writes, and the agent service checks the primary account; an
account change, like a provider change, waits until the agent is idle. These changes apply at once,
as the other profile fields do. `read_agent` and the `update_profile` result return the account,
the backup models and `usageLimitReturn`, the model that the agent left for a usage limit or a provider error (`cause: "provider-error"`). A spent credit balance
that names no reset sets no `usageLimitReturn`, so the agent does not go back to it by itself. An unknown
model or an unsupported effort is an error that names the valid values; OpenBot checks them before
it creates the agent. Without a provider and a model, the new agent starts on the calling agent's
provider, model and reasoning effort, so a team that one agent creates runs where that agent runs.
When the caller's provider no longer lists its model, the new agent starts on the user's default.
When that provider lists no model now, or the caller is a custom agent, the call fails and asks the
caller to try again or to name a model: an empty or partial list is no proof that the model is gone (#11033).
Creation stays this small. The calling agent then configures the new agent, or any other local
agent, with the same tools that act on itself. `openbot.read_agent` returns one agent's setup:
profile, runtime, access, Computer Use, notifications, auto-approve, installed skills, routines,
and the names and transports of the MCP servers it gets. It does not return MCP commands,
environment values, URLs, or headers, because they can hold secrets. `install_local_skill`,
`set_skill_enabled`, `uninstall_skill`, and the routine tools take an optional `agentId`; without
it they act on the caller. `uninstall_skill` never removes skill files that the user changed.
`openbot.update_agents` gives several agents the same provider, model, reasoning effort, access,
Computer Use, or notifications setting in one call. Each agent gets the checks of `update_profile`
and its own `updateAgent` write, in order. A failure for one agent does not stop or undo the others,
and the result reports `ok` with the new settings, or the error, for each agent id. A provider or
model that is not listed fails the whole call before any write.
`openbot.delete_agent` deletes up to 20 other local agents in one call, with their chats and files,
through the same steps as the app's Delete agent: `AgentService.deleteAgent`, then the sidebar and
Library places. A deletion cannot be undone, so the tool asks the owner on one owner-only card
that names the agents, also when the agent has Full access, and a member cannot answer it. Only a
person's message can start it: a routine, a channel task, an external chat, another agent or a
team member's message gets an error and no card. The Team API lets an admin delete an agent from
the app; the tool is stricter and asks only the owner. The tool refuses the caller's own id and an
unknown id. Before the card it checks that each agent is idle; when one is not, it names each such
agent and shows no card. The card adds the id to a name that another agent also has. After an
accept it deletes the agents one after the other and reports `ok` or the error for each id. When
the sidebar or Library cleanup fails after an agent is deleted, the tool logs it and reports the
agent as deleted; the next start removes the places of agents that are gone. `scripts/agent-delete-tool-e2e.ts`
checks these rules.
`openbot.set_commit_co_author` turns off, or on again, the `commitCoAuthor` agent default: the
OpenBot co-author trailer that the developer instructions tell each agent to add to its git commits.
It writes through the same `AgentDefaultsSettings.update` as Server settings › Agent defaults and the
`agent-defaults-v1` host route, so every agent gets the change. The setting applies to every agent,
so the tool asks the owner on one owner-only card, also when the agent has Full access. Only a
person's message can start it, as for `delete_agent`. A request for the current value shows no card.
While the trailer is on, the instructions name the tool, so that an agent does not
tell the user that the trailer cannot be turned off (#7579).
`scripts/agent-commit-co-author-tool-e2e.ts` checks these rules.
An agent can only restrict access and Computer Use, for itself or a teammate. The router writes
only a restriction, so a user change between its check and the write is never undone. Only the
user widens them again, and only the user moves an agent between Ask first and Full access, and changes local script runs. An agent changes MCP servers only with the MCP server tools, after the user's request and approval. A new agent gets
the access and Computer Use limits of the agent that creates it, so a Workspace-only agent cannot
get around its sandbox through a teammate. There is no creation step for skills or routines in
the UI.
The other providers receive the dynamic tool definitions; Claude exposes the same operations through
its SDK MCP bridge. `src/backend/openbot-tools.ts` owns the tool names, descriptions, and Zod
argument shapes used by both declarations. It reuses the profile, section, and routine schemas.
Claude uses the SDK’s `AskUserQuestion` flow instead of the `ask_user` MCP tool.
There is no separate prompt-generation button or review dialog.

Agents can organize teammates and channels into sidebar sections through `list_sections`,
`create_section`, `rename_section`, `delete_section`, and `assign_agent_section`. Assignment takes an
agent or channel id as `agentId` (the store files both under one key), and accepts a null section
to ungroup it; deleting a section also ungroups its agents and channels without deleting them. These tools
use the same `SidebarLayoutStore` as manual sidebar edits, including persistence, validation,
and change events delivered to desktop and connected clients.

`set_backdrop` puts an HTML page behind the user's whole window. The router stores the page like an
`html_render` page, as a message with the item type `window-backdrop` (`CHAT_BACKDROP_ITEM_TYPE`),
so a joined server and the web client need no new event or capability, and an older client shows the
title and the file. A channel turn and a linked chat app turn get a tool failure: their requests
come from other people. Each client keeps the newest backdrop message that is newer than its mark
(`src/renderer/src/agent-backdrops.ts`, per device and browser) in one replaceable slot per agent in
`custom-backdrops.ts`, selects it, and shows a notice with Undo. The mark moves to that message, so
the history of a chat never changes the backdrop again. The desktop reads backdrop messages from the
chat events of every agent; the web client reads only the open chat. The page plays in the locked
frame of a custom backdrop and gets no input.

The optional `bubbles` argument (`yours`, `agents`: `#rrggbb`) goes in the page as
`<meta name="openbot-bubbles" content="yours=#…; agents=#…">` (`withChatBackdropBubbles`), so each
client gets the colors with the page file and the protocol does not change. `WindowBackdrop` reads
them with `chatBackdropBubbles` while that page shows and sets them in
`features/window/backdrop-bubbles.tsx`; the render root gives them to `ChatMessageRow` through the
`BackdropBubbles` context of `@openbot/ui`. They replace the chat color of the reader's own bubbles
and of agent bubbles, not the saved agent `chatColor`. A built-in scene or a picture has no bubble
colors.

`html_render` publishes a visual reply: an HTML page that shows above the agent's reply. On desktop
and in the web client, a button on the page opens it as a file tab of the side panel too. The router
stores the page as a generated `text/html` attachment and adds an assistant message with the item
type `visual-reply:<height>` and the page title as its text (`@openbot/contracts/chat-visual`). A
client that does not know the item type shows the title and the file. A visual message is not
readable: unread counts, latest-message previews and mobile read state skip it. The desktop serves
the page on `openbot-visual:` (`openbot-remote-visual:` for a remote host) with
`Content-Security-Policy: sandbox allow-scripts allow-forms` and the frame script, and the frame has
the same sandbox without `allow-same-origin`. The page runs its scripts and can load files from the
network, but it has an opaque origin, gets no permission, and talks to the app only with the checked
messages of `parseChatVisualMessage`: its height, its theme, its display mode, a link, a message, its
context, the selected text, an image and an app shortcut. The frame script gives the page `window.openbotPage`
(`sendMessage`, `setContext`, `requestFullscreen`, `exitFullscreen`, `displayMode`) over the MCP Apps
methods `ui/message`, `ui/update-model-context` and `ui/request-display-mode`. A link, a message, the
context, an image, full screen and a shortcut need the frame to have the focus and the user's
activation, so a page acts only after a click or a key in it. A message goes at the end of the draft,
and the user sends it. The context is a quote tag of the visual message (in the side panel, of the
message that holds the page) at the start of the draft, so it shows as a quote chip and is saved and sent with the draft; the
page's next context replaces it. The frame script reports the text that the user selects in the
page, and the chat or the panel shows the Quote action of a chat selection over it. Quote, or the
quote shortcut in the page, adds the text as a quote of the page file, so the chip opens the page in
the side panel. In the chat, full screen puts the frame's
box in the top layer with the Popover API, so the frame does not load again; it exits before the app
opens a dialog for the page. Only the renderer's allowlist of shortcuts (`chat-visual-shortcuts.ts`)
leaves the page, as a key event on the frame element. Mobile runs the
page in its own react-native-webview `WebView` (`html-page-view.native.tsx`), in the chat at the agent's
height with no touches, and on the preview screen. It gets the base styles and the app theme from
`chatVisualDocument` with `bootstrap: false`, from a string at `about:blank`, and a
`form-action 'none'` policy. The view has no `onMessage` and injects no script, so
react-native-webview adds no message handler or JavaScript interface, and the page cannot reach the
app; never run a page in an Expo DOM component, which has a bridge to the app. A
tapped web link opens in the browser, and the page goes to no other address. A link opens only
within a second of a touch: Android WebView asks the app only about main-frame GET loads and gives
no cause, and WebKit calls a script `click()` on a link a click. iOS keeps the page storage in memory (`incognito`); Android turns off DOM storage
and third-party cookies, because its `incognito` clears every web view of the app. An Android build
without the native module shows the page with no scripts. `html_preview` lets the agent look at a page before it publishes it: the main
process draws it in a hidden window with its own in-memory session (`ChatVisualPreviewer`)
and returns a PNG, the content height and the console lines. The file preview shows an HTML file in
the same frame. On desktop, a shared or workspace HTML file preview gives the client a temporary
`openbot-visual://preview/<token>` page URL beside its bytes. `FilePreviewPages` keeps only local HTML
that already passed the existing file-access checks, in a bounded in-memory registry. The page
protocol accepts only an opaque token, never a file path, and uses the same sandbox response as
HTML attachments. The server-owned preview state releases its page on replacement, close or
disposal; stale preview responses release their unused pages. Main clears the registry before an
application-controlled renderer load, after a main-frame document navigation commits, when the renderer
exits, or when its web contents are destroyed. Cancelled navigations retain the live renderer's pages and
deep-link readiness. A generation captured before file resolution prevents old requests from registering
pages after a clear. Accepted
addresses remain valid until release or clear, including when the user switches to source and back. At
most eight pages can be held. A full registry or a page above the existing 8 MB limit falls back
to source. Only local file previews use this HTML MIME override; attachment imports keep their
existing MIME types. Downloaded remote files keep their existing preview path and are not registered here.
`FilePreview` is local IPC data; this optional field does not cross the Team API or change its frozen adapters.

Codex fixes dynamic tools at provider-session creation; resume does not update them. A local
`provider-toolsets` manifest records the tool fingerprint for each new Codex session. Sessions with
missing or outdated fingerprints are replaced before the next turn, using the existing history
handoff while retaining the public thread, agent identity, workspace, and stored conversation.
Unchanged fingerprints resume the existing session. Pending history handoffs are written before
the replacement is bound, reloaded after restart, and removed after a turn accepts the handoff.

The same handoff carries a chat to another provider after a provider switch. It holds the user and
assistant messages after the last context-reset marker, with attachment names only. OpenBot stores
no tool steps, so the work log comes from the providers. At the switch, before the old sessions are
retired, `ThreadLifecycle.readWorkSteps` reads each active session with the provider history read
through the client that holds it, with a 10-second limit. The switch then checks again that no turn started.
Only after the switch is stored, `saveWorkSteps` writes the rendered steps of the 60 newest turns to
`provider-work-steps/v2/<sha256(session id)>` (mode 0600), or `{}` for a session with none. The sessions
are retired before the write, so a turn that starts during it keeps its new session and reads the
provider instead. The file is
deleted and reconciled with the other session files, and a file that does not parse counts as no
capture. The handoff does not read a provider. A session without a capture, such as one that no
client held, gives no steps. `readCapturedSteps` (`src/backend/agent/handoff-tool-steps.ts`) renders
the work log: commands with exit code and output tail, changed file paths, tool
calls, searches and progress notes. The handoff adds the steps of each turn that matches a
transcript message. Each field is redacted before it is cut, and each turn has a
size limit. Reasoning, diffs, images and other provider-private state stay with the provider that
made them. A failed capture leaves that session's steps out. Codex returns tool steps from
its stored rollout. Claude returns only notes. An ACP agent keeps only the text and thinking of its
turns, so it also gives only notes, and only while its process holds the session.

The optional `agent-profile-generation` Team API endpoints remain available. They use a separate
provider client with tools restricted and validate drafts before returning them. Their save path
retains its recovery and retry guarantees:

A profile-creation marker is written before its workspace or agent row. Startup removes
uncommitted creations before mailbox initialization and queue draining, while a committed
retry receipt preserves the agent and its introduction. The existing sidebar reconciliation
removes assignments for recovered incomplete agents.

Reviewed instructions use the existing profile description. Profile saves coordinate
SQLite with the separately stored sidebar layout, rolling back section assignment
on failure. Updating an existing profile and its retry receipt shares a SQLite
transaction. Creation follows the existing workspace/initial-message flow with
cleanup on failure. Receipts make retries after a lost response return the saved
agent. This does not introduce a schema migration or alter released protocol codecs.

## Agent instruction file

An agent keeps its standing rules (persona, style, steps) in one file at the root of its workspace:
`AGENTS.md`, or `CLAUDE.md` when only that file exists. The profile description is a short summary
for teammates and the Team API; it keeps its meaning and its 2,000-character limit.

- `src/backend/agent/workspace-instructions.ts` finds, reads and saves the file. A link that goes
  outside the workspace is refused. A save writes the first file that exists, else it creates
  `AGENTS.md` with mode 0600. An existing file keeps its mode; a hard link to it is replaced by a
  new file. A save never deletes the file.
- The editor sends the text that the edit started from. When the agent changed the file after
  that, main refuses the save. The editor keeps the user's text, says that the agent changed the
  file, and a second Save replaces the agent's version.
- The agent settings show the file as "Instructions" for a local agent only
  (`agentInstructions` IPC group). The row in the Knows group opens a page
  (`AgentInstructionsView`): a bar with the file name, its folder, Show in Finder and Edit, then
  the file as Markdown. Edit puts the whole file in a field on the page that saves only on Save.
  Show in Finder sends only the agent id; main finds the file, or the workspace when it has none.
  The Team API does not carry the file.
- `InstructionsChanges` (`src/backend/agent/instructions-changes.ts`) reads the file when the first
  turn of an agent starts and again when a turn ends. When the text changed, the turn ends with an
  `instructions-change` system line, "Updated its instructions". The baseline is one per agent, so
  two turns at the same time show the change once. A save in the editor moves the baseline, so
  the user's own edit does not show as the agent's. A turn that a restart settles shows no line.
- The line carries `instructionsChange` (`before`, `after`) when both texts fit the editor limit.
  The message stays in `projection_thread_messages.message_json`, so no migration is needed. The
  Team API projections do not copy the field: a remote client sees the text only. View opens the
  Instructions page, and does not show in a channel; Undo saves `before` with `after` as the expected text, so main refuses it after a later
  change. A save on the page or an Undo updates the page and each line of the same agent. The
  unread counts skip the line.
- The developer instructions name the file and tell the agent to keep its rules there.
  `workspaceInstructionFiles` in the provider descriptor lists the files that each CLI reads by
  itself from its working directory. `ThreadLifecycle` adds the text of the file, at most 32,000
  characters, only when the CLI does not read that file. Claude in workspace-only mode reads user
  settings only, so it gets the text.
- The text is redacted, and a `</agent_instructions>` tag in it is escaped.
- Codex keeps the instructions of a loaded session: the developer instructions, and the
  `AGENTS.md` that it read when the session started. The Codex tool fingerprint therefore includes
  the file name when it is not `AGENTS.md`, and the file text. A change to the file starts a new
  Codex session. Other providers read the file again when they start or resume a session.

## Claude agent context in turns

Claude puts the developer instructions in the system prompt (`systemPrompt.append`). The prompt
cache holds the system prompt before the chat history, so one changed byte in it makes the next
request write the whole history to the cache again (#20432). So for Claude, `ThreadLifecycle` sets
`agentContextInTurns`, and `developerInstructionParts` takes the lines that depend on the agent's
state out of the system prompt: the profile, About me and the rules for every agent, the folders and access, the MCP app lines, the Vault,
the hosted disk, home skills, Computer Use, automation, quick acknowledgement and the co-author
trailer. They go in the `agentContext` thread parameter. `TurnContext` sends them in an
`<openbot_agent_context>` block with the next user message when the text is new or changed, and
again after a compaction or a new process that lost the turn state. The history readers remove the
block (`isTurnContextBlock`). The fixed rules, the response style and the memory rules stay in the
system prompt. Other providers keep all lines in their instructions.

`bun run test:claude-cache` changes each of these inputs and fails when the next turn does not read
the earlier prompt from the cache.

## Agent import

Server Settings > Import moves agents from a `.zip` export into the local host, or into a remote host
that serves `agent-import-v2` or `agent-import-v1` (see [Agent import from a joined server](servers.md#agent-import-from-a-joined-server)).
The format is `openbot-import.json` plus `agents/<key>/`
folders. `resources/agent-import/grok-bot/SKILL.md` writes it and `src/main/agent-import-manifest.ts`
reads it; both are a product contract, so add only optional fields and raise `version` for a change
of meaning. The renderer never names a path: `agent-import:choose` opens the dialog in main, and
`AgentImportService` keeps the checked export under a single-use token, with the SHA-256 of its size
and central directory; `apply` refuses a file that changed. `src/main/agent-archive.ts` reads only the
central directory (ZIP64 too) and inflates one entry at a time from disk, with its size and CRC
checked, so a local import has no size limit, only 200,000 files. Files in `.git` and
`node_modules` folders are left out with one warning, for this import and the transfer. `stage` rejects paths that
`isUnsafeArchivePath` in `skill-package.ts` refuses or that name a Windows drive. `apply` skips an
agent whose workspace files need more free disk space than there is, checks all
skills of an agent, creates it through `AgentService` and publishes skills through the local skill
library; an agent whose step fails is deleted with the skill revisions it published, and the others
continue. An optional `channels` list carries Grok Bot group chats. After the agents, each selected
channel is created through `ChannelService.command` as the local user (`host.channelActor()`), with
the members and lead mapped to the new agent ids; a channel needs one imported member, and one whose
memory step fails is deleted. Step 1 offers two ways to add the export agent: its Grok Bot link, or the skill set up by hand.
`agent-import:read-skill` and `agent-import:save-skill` give that skill from the app's resources
(`extraResources` in `electron-builder.yml`); main opens the save dialog, so the renderer names no path. No schema change is needed.

## Instance transfer

Server settings > Transfer moves a server's agents and server settings to another OpenBot server with
one `.zip` file. It is a separate format from the Grok Bot agent import. The first screen offers "Export
from this server" and "Import into this server". The section shows for this computer's server, and for a
joined server with `instance-transfer-v1` when the user is an owner or admin (see
[Instance transfer with a joined server](servers.md#instance-transfer-with-a-joined-server)). The web
client does not show it; the phone shows it for a joined server. App preferences, the default model and
the providers that are off belong to the app, not to a server, so they are not in the file.

The file has `openbot-transfer.json` at its root, `agents/<key>/` folders (`avatar.<ext>`,
`skills/<slug>/` and `workspace/`), and `shared/` for `~/OpenBot/Shared`. The manifest is
`{ format: "openbot-instance-transfer", version: 1, source, agents, settings, shared, signedIn }`.
`src/main/instance-transfer-manifest.ts` writes and reads it with Effect `Schema`; it is a contract
between app versions, so add only optional fields and raise `version` for a change of meaning. A file
with a higher `version` is refused. An invalid agent is left out with a warning and the others are
offered; invalid settings are left out the same way.

Each agent carries its profile (name, title, instructions, avatar seed, colour and image; the exact
colour is in the optional `avatarColor` field, and an older app draws the nearest `avatarHue`), provider, model
and reasoning effort, notifications and busy-message mode, its routines (schedule, limit and missed
policies; one-time routines are in the optional `oneTimeRoutines` field, so an older app skips them and
keeps the agent), its memories (with the essential or searchable choice the user made) and the skill folders
in `.agents/skills` and `.claude/skills` that OpenBot does not manage. Workspace files are optional
and leave out `.openbot/`, the skill folders, links, and every path `isUnsafeArchivePath` refuses
(`.git`, `node_modules`, `.env*`, private keys, nested archives). Server settings are optional: MCP servers,
custom model providers, custom ACP agents (as a warning, see below), sidebar sections and routine flows
between exported agents. A custom provider model keeps its optional `contextWindow`, `maxOutput`,
`reasoningEfforts` and `inputs`; an app that does not know a field ignores it.

No secret is in the file: MCP variable and header values are empty, custom providers have no key or
headers, custom agents keep only the names of their variables, and `signedIn` lists provider ids,
never tokens. Arguments and URLs can hold a token too, so the export empties the value of a flag or
`name=value` argument whose name says it is a secret, and removes the user, password, query and
fragment of a URL, also of a URL in an argument such as a connection string. An MCP address keeps only
its origin, because some services keep the access key in the path; `cleared` names each item it changed, and the import asks for those values again. Messaging connections, connectors, team and account
sessions, browser data, agent API key values, folders outside the workspace and webhook secrets are not
exported. Shared tables (`Shared/Data/agent-data.db`) are left out: their owners are agent ids, and the
only read path for them (`AgentTables`) cuts long cells, so a copy needs a database host operation.
`Shared/Transfers`, which holds the files of messages, is not copied as files: those files go with the
chat history.

Fields added after version 1 shipped are optional, so an older app ignores them:

- `agents[].preferences` (`src/main/instance-transfer-preferences.ts`): access, Computer Use, the agent
  defaults, fast mode, backup models, hidden state (`hidden`, with `hiddenWorks` from an app that keeps
  a hidden agent at work), and the owner's notification level, pin and
  approval choice, plus the names of the agent's API keys and the count of its outside folders. A file
  can come from anywhere, so the import applies only values that keep the agent at or below a new
  agent's permissions (`workspace` access, Computer Use off, a setting off, "ask first"). "Local
  scripts", "Agent starts new chats" and "always allow" that were on become warnings. A member's
  import does not change the owner's pin, level or approval choice.
- `channels` and `exporter`: each channel with at least one exported member, with its title,
  instructions, members and lead as agent keys, icon, image (`channels/<key>/image.<ext>`), isolated
  and archived state, memories, routines and webhook routines. The import creates a channel with the
  imported members only, as the importing person (`channelActor`, or the member). A channel step that
  fails deletes that channel.
- `agents[].webhookRoutines`, `channels[].webhookRoutines`: routines that a webhook starts, with their
  event type and filters. The import saves each one through `HostEventsService`, which gives it a new
  address and secret, and a warning tells the user to give them to the sender.
- `settings.workflows` (`src/main/instance-transfer-workflows.ts`): each workflow's graph, with an
  agent step and a channel output named by key. A messaging connection is left empty and the
  workflow is marked `relink`; a webhook trigger needs a new address, which the user makes in the
  workflow, because its secret shows only once.
- `settings.routineFlowPositions`: the node places that older clients saved for each routine canvas,
  as `routine:<key>` or `agent:<key>`.
- With "Include chat history" (`includeHistory`, this computer's server only; `instance-transfer-v1`
  does not carry it), `agents[].history` names `agents/<key>/history/index.json`, which lists the
  agent's own chat and side threads (title, title source, origin, archived state, routine key) and the
  files of their messages. Messages are in JSON parts of 200 (`src/main/instance-transfer-history.ts`)
  without queue state or reactions; a sender agent is named by its key. `channels[].messages` names
  the parts of a channel's shown messages; their file cards stay behind.

The import writes chats after every agent and routine exists (`AgentHistoryTransfer`,
`src/backend/agent-history-transfer.ts`). Each batch of 200 messages is one `thread.history-imported`
event through `persistConversationChanges`, with its files copied as generated attachments of the chat
in the same transaction, as a branch copies them. Messages get new ids; a reply, a sender agent and a
routine card point to the copies. `ThreadLifecycle.buildProviderHandoff` gives the first session of a
thread with that event and no provider session the imported history, as it does for a branch. Channel
messages go through `ChannelStore.update`, so their `channel.changed` events keep them; each gets a new
id and no task, and the person who exported becomes the person who imports. Imported chats and
channels are marked read for the importing person.

`InstanceTransferService` (`src/main/instance-transfer-service.ts`) writes the archive one file at a
time, stored and not compressed, to `<name>.zip.part`, and renames it when it is complete. The writer
(`src/main/transfer-zip-writer.ts`) writes ZIP64 when the file needs it. It reads a file over 1 MiB
from disk in parts of 1 MiB and gives it a ZIP64 local extra field, so it can write the sizes after
the data. Older releases read these files, because their reader takes the sizes from the central
directory. Import uses the same reader and checks as the agent import (`src/main/agent-archive.ts`):
the file stays under a single-use token with the SHA-256 of its central directory, under 64 GB and
500,000 files (`INSTANCE_TRANSFER_LIMITS`). `apply` first adds the custom providers that are missing. It never saves a custom ACP agent:
a saved custom agent starts its command to list its models, so a warning names the agent and its command,
and the user adds it again after checking it. The models of an added provider are not listed yet: a save does not wait for
model discovery, and the provider has no key until the user enters it. So an agent on such a model starts
on the default model, and a warning asks the user to choose it again when the provider is ready. Then it creates each selected agent through
`AgentService` and the local skill library. Files go to the workspace root, and a name that is already
there is saved beside it. Like the export, the import never writes `.openbot/` or the skill folders. An agent whose step fails is deleted with the skill revisions it published,
and the others continue. A model that this computer does not offer, or whose provider is off, leaves
the agent on the default model with a warning. Last, it adds MCP servers whose name is new, turned off, because a file can name any command, creates
missing sidebar sections by name and assigns the new agents, connects routine flows with the new
routine ids, and copies Shared files that are not already there. The result lists the providers that
were signed in on the other computer and are not signed in here, each with a sign-in button.

## Agent templates

An agent template is a link-only copy of one local agent: the name, title and instructions, the
avatar, the routines, marketplace skills as references to approved versions, and local skills as
their `SKILL.md` text. It has no workspace files and no memories. The Publish button in the chat
header opens `PublishAgentDialog`; `src/main/agent-template-service.ts` builds the snapshot, stops
when a text field looks like a secret, and posts it to the Account Worker. The Worker keeps one row
per account and local agent in D1 `agent_templates`, so a second publish updates the same link.
Unpublish clears the row's content and images and sets `unpublished_at`, but keeps the row, so the
same agent published again gets the same link. An account can have up to 5 published agents; the
Worker checks this in the statement that writes the row, so a client or two requests at once cannot
pass it, and unpublished rows do not count.
There is no review and no marketplace listing. Before a publish, the renderer draws a 1200×630 share
card (`agent-template-card.tsx`) with the agent's Bloub, name and title. It draws it there because
the avatar and its fonts are there, and it uses a `data:` URL because the Content Security Policy
refuses `blob:` images. The card has the shape, the colour (also a preset such as `sky` or `navy`,
from `AgentTemplatePreview.avatarColor`) and the face of the agent. A plush seed gets a felt card
(`felt-card-art.ts`) and a flat seed (`avatarStyleForSeed`) gets a flat card (`flat-card-art.ts`). The
card is public, so it never shows the uploaded photo, the instructions (a missing title leaves the
role line empty) or the creator name, and the page head of `/agents/<id>` does the same
(`apps/auth-api/src/lib/agent-template-head.ts`). `bun scripts/agent-template-card-e2e.ts` draws all
shapes in both styles and checks this. The Worker accepts only a PNG of that size, stores it in R2, and serves it
as the page's `og:image`, so a post on X shows the agent. `openbot.run/agents/<id>` is a public
card page, tinted with the avatar colour. The Bloub library uses browser-only APIs when its module
loads, so the page loads the avatar and its colour in the browser after hydration. Its button opens
`openbot://agents/<id>`, the third renderer link kind in
`src/main/deep-link-router.ts`. The app then shows the template in `AgentTemplateInstallDialog`;
like a plugin link, the link itself installs nothing. The page's fallback line also links
`/app?agent=<id>`, where the browser client shows the same preview. In the same way, the invitation
page links `/app` with the four invitation fields, and a plugin page links `/app?plugin=<slug>`. The
browser client removes these fields after it reads them and opens the join dialog or the marketplace
listing. It never joins or installs without a press.
