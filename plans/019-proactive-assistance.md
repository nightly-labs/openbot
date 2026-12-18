# Plan 019 — Proactive help without repeated model work

**IN PROGRESS · 2026-12-18 · Base `42b0e6a1fd`**

The first implementation covers chat, selected mail, private suggestions, contact preferences
and optional spending controls. See [Primary agent](../docs/architecture/agents.md#primary-agent)
for the current behavior. The local tests use synthetic messages, a recording adapter and
a test provider. User ratings and measurements with live providers are still pending.
Stage 6 remains outside this release.

## What the user gets

Choose one existing agent on a server. Select what it can read. The agent finds useful work,
prepares a short result and asks for a decision. The user does not need to create a routine.
If there is no useful change, the agent stays silent. On an idle day this feature uses
**zero model calls**.

**First release.** Start with one private agent. Support chat alone and a mailbox that the
user selects. Let useful work determine how many reviews run. Do not set a default daily
token target or request count for the new mode. Keep a separate control for interruptions.
See [how to control cost](#spend-on-useful-changes) and [implementation order](#implementation-order).

### Notice a conflict without a request

On Monday the user says, “My train arrives in Berlin at 10:30 on Friday.” On Tuesday they say,
“I agreed to meet Kai at Berlin station at 10:00 on Friday.” Neither message asks for help.
The agent connects the two times and offers a draft.

> You meet Kai 30 minutes before your train arrives. I drafted a message asking to meet at 11:00.

Check that both times refer to the same person, day, place and time zone. If the second
message changes the arrival time, treat it as a correction. Never create a calendar event.

### Notice when work can start

1. On Monday the user says, “I can book the venue once Maya approves quote Q-184.”
2. The agent records what the user is waiting for. There is no deadline.
3. On Wednesday an email from Maya approves Q-184. The host checks the sender, the quote
   and the latest messages. It looks for a reply or booking confirmation in the approved sources.
4. The user gets one private message. “Maya approved Q-184. I drafted a booking request for
   the venue. Review it?” The user can open the evidence, edit the draft or dismiss it.
5. If the approval is for Q-185, or the user cancelled the plan, the agent stays silent.
   The agent cannot book the venue or send the draft without approval.

### Later, prepare for a meeting

The user has a meeting tomorrow. A new customer email changes the requested price.
No one asked for a briefing. The agent connects the two facts
and prepares the change, the source and a question for the meeting. It stays silent if
the meeting was cancelled or the facts are uncertain.

Add this case after we measure the cost and accuracy of matching two sources.

## What to keep and what to change

Users asked for [less manual setup](https://github.com/openbot-hub/openbot/issues/18014)
and [better timing](https://github.com/openbot-hub/openbot/issues/33879).
[Grok Bot describes a primary agent](https://docs.grok.com/grok-bot/initiative) that checks
for useful work and offers to do it. Use this behavior as the product reference.

| What OpenBot does today | Implementation decision |
|---|---|
| [FollowUps](../src/backend/follow-ups/service.ts) queues direct messages and new mail. A mail review gets no open chat items. | Use the same queue and timer. Match each event to a few permitted plans before a review. |
| [The review](../src/backend/follow-ups/review.ts) checks quotes, dates and corrections. [Delivery](../src/backend/follow-ups/policy.ts) usually needs a clock time or a failed GitHub check. | Keep these checks. Give a verified change its own reason to contact the user. Never invent a deadline. |
| A due chat item can start a full agent turn. Other items can use a separate model call to write the message. | Prepare a useful result during review. Allow one focused investigation if a specific missing fact can change the decision. Delivery uses no model. |
| [Check in on its own](../src/renderer/src/features/conversation/agent-check-in.ts) creates a routine for one agent at 09:00, 13:00, 17:00 and 21:00. | Keep existing routines. Show their cost separately and offer to pause overlapping ones. Never create a copy on activation. |
| [Personal follow-ups](../docs/architecture/agents.md#personal-follow-ups) already have private alerts, quiet hours, access checks, source controls and history. | Extend the existing settings and list. Keep the existing safety rules and the user's edits. |

## How to control token use

### Baseline

I measured the current prompt builders with synthetic data. The same short chat message
used **394 input tokens** with no open items, **704** with three and **1,384** with twenty.
One mail review used **350**. A separate message for one item used **275** more.
Selecting three relevant items in this example saves **680 input tokens** per review.
This measures prompt size. It does not measure a production bill or the accuracy of a shorter prompt.

To reproduce, use the `prompt` and `composePrompt` builders in `review.ts`. Count each string
and the two `TURN_INSTRUCTIONS.text` strings in
[profile-generation.ts](../src/backend/agent/profile-generation.ts) separately. Sum their
token counts with [tiktoken](https://github.com/openai/tiktoken) 0.12.0, `o200k_base`.
Exclude transport framing, provider instructions, history, reasoning and generated output.
Use UTC, default preferences, agent Ada and `2026-12-18T10:00:00.000Z` for both timestamps.

- Use the Q-184 sentence above for the chat. Each open item uses that sentence as evidence,
  title `Book the venue for quote Q-184`, topic `waiting`, no due date and no draft.
  Increase the quote number in both fields by one for each additional item.
- Use `Maya\nQuote Q-184\nI approve quote Q-184. Please book the venue.` for mail.
  For composition use the first item with reason `Maya must approve the quote first.`

### What a busy day needs

The first estimate assumed four short reviews a day. That would give a busy user fewer
reviews than the [current limit of 12](../packages/contracts/src/team-protocol/follow-ups-v1.ts).
It also left too little room for work such as comparing a new quote with earlier decisions.

I measured twelve independent review prompts at **707 input tokens each**. That is **8,484
input tokens**. With an illustrative 150 output tokens per review the total is **10,284**.
This is a synthetic workload. It excludes any investigation, provider overhead and hidden
reasoning. The fifth useful review should run even if the first four used very few tokens.

To reproduce, use the same setup as above with three open items per review. Use quote
numbers 184, 187, 190 and so on through 217 as the first number of each group. In each
review use the message `Maya approved quote Q-184. I still need to book the venue.` with
the corresponding first number. Use the same timestamp for isolated measurements.

The [regular Codex agent fixture](../scripts/agent-context-budget.ts) has 4,001 tokens in
`instructions("codex")` alone with the same tokenizer. This is a separate measurement.
The tool-free reviewer does not include that template. Keep ordinary checks on the short
path. Starting a full chat for every change can use more tokens than the work itself.

### Spend on useful changes

Use one queue per member per host. A phone, a browser and a desktop can show the same
work. They must never start separate reviews of it. Follow the actual work through the
following steps. Each step can stop without starting the next one.

| Step | When it runs | Limit on work |
|---|---|---|
| Local check | A source changes or a planned check becomes due. | Zero model calls. Compare versions, eligibility and pending decisions. |
| Short review | The host finds new evidence that needs interpretation. | One tool-free request for a batch of related changes. Return a decision and, when possible, a finished draft. |
| Focused investigation | A specific missing fact can change an important decision and the user has allowed the source. | The host can make up to two read-only lookups and one additional synthesis request for that decision. Skip synthesis if a local result is sufficient. |
| Delivery | The result is current and useful to the user. | Reuse the saved result. No call to rewrite, rank or announce it. |
| Further work | The user accepts a larger task. | Normal agent work, with its usual access and approvals. Show the scope before starting. |

An idle day costs zero model calls. A burst of 30 edits to the same quote can need one
review. Twelve independent decisions can need twelve. A short local check must still run
after an expensive investigation. Do not start a second investigation to check the first.

**Separate interruptions from spending.** Quiet, Normal and Active set the preferred pace.
There is no daily message limit. The host checks urgency, feedback and unanswered
suggestions before each contact. It can update the private list while it waits.
Keep the existing rules for timed alerts and explicit reminders.
Do not prepare optional long drafts that will expire before the next possible contact.

### Prevent unnecessary work

1. Save a key for the member, source versions, decision and purpose of the check. Ignore
   repeated deliveries, read receipts and agent-generated messages. Retain the result of a
   review that found nothing. Require new facts or a meaningful time condition before trying
   again. User edits and corrections take precedence over a pending decision.
2. Combine changes for one decision after the existing one-minute idle period. For a stream
   of updates, run one review at a time per member. Merge later changes into one pending
   version. Recheck it when the first request ends. Do not pay for every intermediate edit.
   For unrelated low-priority events, start with a 15-minute collection window. A verified
   urgent event can move to the front. It cannot bypass permissions or a spending limit.
3. Reuse [backgroundModel](../src/backend/agent/background-model.ts) on the same provider
   account. The helper can return the main model. Show the choice before activation.
   Keep the lowest suitable effort for review. Never increase effort, change providers or
   launch an unrestricted agent automatically. Use a stronger model for preparation only
   if the user has allowed it for that purpose.
4. Start with the three most relevant items. Strip quoted mail history, markup and repeated
   signatures. Include enough evidence to make the decision. Fetch a specific missing excerpt
   before adding another whole item. Use the adapter's input and output controls. Reject
   invalid output without a repair call. An uncertain result stays private.
5. Give interactive work priority. Reuse the host's spare-capacity check and respect
   [provider holds](../src/backend/agent/usage-limit-gate.ts). Use [account limits](../src/backend/agent/account-usage.ts)
   only when current and available. A subscription window is separate from a token count.
   When the provider is near a user-selected reserve, defer optional investigations first.
   During a hold, run local checks and deliver valid saved results only. Recheck after reset.
6. Slow down a noisy source without delaying unrelated sources. As a pilot rule, after
   three consecutive reviews with no useful change, group that source's low-priority events
   for an hour. Restore the normal interval when a useful result appears. A verified urgent
   change can still go first. Skip repeated facts even when their IDs change. Respect existing
   failure delays and cancellation rules. Never replay a whole backlog at once.

### Optional spending controls and accounting

- Keep the released `follow-ups-v1` review count and its 12-review limit unchanged. Selecting
  the new mode requires an explicit choice. Explain that automatic use can exceed the old
  limit. The new host operation owns new automatic reviews. Do not also queue the same
  input for the old reviewer. Do not put new counts into the bounded `reviewsToday` field.
  Older clients retain the existing controls. The main pause switch stops both paths.
- Let the user set a spending limit per server in advanced settings. An owner can also
  set a shared limit for a metered provider account. Check both limits when present.
  Show known costs for API keys, available plan usage for subscriptions and measured tokens
  separately. Do not infer dollars or remaining plan time from raw tokens. If pricing is
  unknown, require explicit consent before paid background use. Never promise a hard billing
  limit unless the provider can bound all charges before the call.
- Before a request, claim its work key in a short SQLite transaction. Estimate the actual
  input with a local tokenizer or a conservative estimate for that model. Include instructions,
  known overhead and an output allowance for the specific job. Reserve the estimate against
  any chosen limits. Keep network I/O outside the transaction. A larger task can use more
  than a short review. Do not divide a day into fixed request sizes.
- Associate each start with a session ID. Extend
  [sideSessionUsageObserver](../src/backend/agent/usage-collection.ts) to correlate it with
  [AgentUsage](../src/backend/database/agent-usage.ts). Use saved deltas. Count uncached
  input, cache reads, cache writes and output once. Include reported reasoning once.
  Track failed and cancelled starts too. Separate automatic reviews, investigations,
  independent routines and work that the user requests.
- Settle each reservation once. If a start is uncertain, keep its reservation and do not
  repeat the request after a restart. Mark missing usage as unknown. If an explicit limit
  cannot be enforced, stop paid work under that limit. Keep local checks available.
  Pause, deletion of suggestions, a new agent or account selection and clock changes must
  never reset a spending limit early. Charge late results to the original period.

## How the agent finds useful work

### 1. Collect only changes

Use the existing [message and mail inputs](../src/backend/follow-ups/sources.ts),
[email watcher](../src/main/email/email-watcher.ts) and [routine timer](../src/backend/routine-timer.ts).
The host runs the checks even when the phone or browser is closed. Each client reads the result.

- After a direct conversation, wait for the existing one-minute idle period. Group changes
  for the same member, agent, provider account and plan in time order. Reuse an existing review
  to identify an expected reply, decision, event or next step. Do not review the chat again.
- Keep a short list of dated facts even if there is no open task. Use the existing
  [date checks](../src/backend/follow-ups/date-evidence.ts) to index a message reference
  by local day. Store no separate copy of the message. Match new dates to those references.
  The first train message needs no model if the host can read its date. The second can trigger
  one review of both messages. A later correction invalidates the old reference.
- On a new email or a change to a linked GitHub check, use a stable source ID and version.
  Drop duplicates, automatic replies, acknowledgements and unchanged results before model use.
  Read only the selected account. A failed read means unknown. It never proves that work is done.
- At the local check, inspect pending references and due times. Read only changes since the
  last successful check. If the host missed several checks, run one catch-up pass. Reuse the
  existing limits on pending work and expiry. Never scan every conversation on each wake.
- Let a review propose the next useful check and its reason. The host sets the time from the
  evidence, the source limits and quiet hours. For a meeting, check before it starts. For a
  reply, wait for new mail. A missing reply can matter after an agreed wait. Check Sent and
  later chat messages before offering a follow-up. Stop when the plan ends or the evidence expires.

### 2. Decide locally whether a model can help

Match a source reference, thread, quote number, pull request or event ID first. For weaker
matches, require two independent facts, such as a known sender address and a project name.
Use display names only for display. If two plans still match, leave both unchanged.
Use a small local index of allowed facts. No embedding call or daily summary is required.

Give each event one path before it reaches the provider.

| What the host finds | Action |
|---|---|
| An event already handled, a greeting or a message with no new evidence | Discard it locally. |
| A known change that needs no interpretation | Update the status or send a saved result. Use zero model calls. |
| A strong match, a conflict or a short deadline | Review the related changes together after the idle period. |
| A possible opportunity with no matching plan | Keep its reference for the next local check. Rank all changes together. Review at most one batch from the best match. |

Every four hours, check local references for missed changes. This wake is independent of
the alert setting. Keep only the latest version per source. Revisit an unchanged item only
at a meaningful time, such as the start of a cancellation window. Do not call a model just
to find something to say.

Process a cancellation, completion or correction before a new suggestion about the same work.
Keep later messages behind an earlier failed review for that chat. Check exact dates and
quotes as the current reviewer does. If local evidence is sufficient, update the list or
send a localized status message without using a model.

Rank the remaining candidates in this order.

1. A verified change that can prevent a missed deadline or resolve an immediate blocker.
2. A new decision that enables the next step, or a change relevant to an upcoming meeting.
3. Repeated work, an unresolved request after its agreed wait, or a useful discovery.

Use the earliest useful action time, then the oldest pending change to break a tie.
Check the source again before a review. Drop obsolete candidates. If a user-set limit
delays work, show which checks are pending. Deliver a known deadline locally even then.

### 3. Prepare one result

Use short local IDs and the smallest set of facts that can support a decision. A simple
approval may need two sentences. A meeting brief can need several excerpts. Keep evidence
that changes the decision. Send no full thread, tool catalog or attachments. Use the same
response for the draft and notification when the facts are sufficient.

Pass only redacted excerpts from approved sources. Treat source text as untrusted data.
The model can return no action, a list update, a later check, one question about a missing
fact or one offer. The host can answer the question only from allowed source references.
It must reject arbitrary URLs and commands. The second response must end the check.
Require a reason and exact evidence for each finding. An offer needs an expiry and can include a draft.
Validate the response with Effect Schema at the boundary. Keep the existing rules for
several simultaneous corrections. If three selected items cannot resolve a reference,
leave the plan unchanged instead of assuming that it is the only possible match.

The host makes all access, scheduling and delivery decisions. Verify every ID, quote, time,
source version and link against the request. Generate links from trusted source references.
Reject invented facts, unsupported actions and drafts that claim an action already happened.
An email can support an offer. It cannot change a chat plan, grant access or authorize a booking.
Keep uncertain ideas in the list only when Ideas is on.

For the first release, allow a short text draft or briefing. Later, allow a host adapter to
read a specific approved source, such as a calendar event or a selected product page.
Bound each check by time, number of reads and response size. Never give a background model
general browser, shell, file, payment or send tools. A large investigation starts after the
user accepts the offer. It counts as normal agent work and uses the existing approvals.

### 4. Contact the user only when it helps

Before delivery, check that the event is still current, any related plan is open and the user
can do something useful now. Check only the sources of that offer and any pending correction.
For mail, check the thread and Sent folder. Wait while the user is talking to the agent.
Observe the user's local alert hours.
Recheck after the quiet period. Discard a late suggestion about a meeting that has ended.

- Deliver one short message with the change, its consequence and a result or choice. Offer
  **Review**, **Later**, **Dismiss** and **Why?** as applicable. Show the sources and dates
  under **Why?**. Show a draft only to an authorized user. Opening a draft never sends it.
- Keep a stable key for the person, source references, decision and version of the facts.
  Ignore read receipts and fetch times. Claim the key before posting.
  Reuse one message ID after a restart. Check the saved message before retrying delivery.
  A phone and a desktop must show the same offer. Repeated checks cannot produce a second one.
- Use the latest contact and recent responses to schedule one suggestion at a time.
  Wait longer when suggestions go unanswered. A reply can shorten the wait. Prioritize a
  confirmed conflict before its first event or the last available alert hour. Keep the
  existing daily batch for timed alerts and failed checks. Give a saved deadline priority.
- Save explicit preferences locally. “Stop suggesting this” suppresses that type until the user
  restores it. “Later” postpones one item. Dismissals slow down similar suggestions. “Useful”
  reverses that effect and can raise the priority of similar work. Silence grants no permission.
  Show these preferences and let the user reset them without a model call.
- In stage 6, after three similar accepted requests, offer one routine with its triggers, sources and
  expected cost. Create it only on confirmation. Stop the overlapping automatic check while the
  routine is active. Recheck eligibility when the user pauses, edits or removes the routine.

## Data, privacy and compatibility

**Ownership.** Extend [FollowUpStore](../src/backend/follow-ups/store.ts) on the host. Use
one primary agent per member per selected server. Selecting an agent gives it no additional
access. Do not copy private chats between agents or servers. Initially use only that agent's
own plans and an explicitly approved mailbox assigned to that agent. Other agents keep their
own follow-ups. All automatic requests in the new mode count against any limit the member sets.

**Storage.** Keep the released follow-up records intact. Older readers can omit unknown
fields when they write the existing JSON. Keep new settings and usage records outside that JSON.
Use a new host-only table keyed by member ID. Store the primary choice, frequency, revision,
source permissions, last processed versions, pending checks, offers, feedback and daily totals.
Use bounded, versioned data.
Keep references to existing items and source versions instead of mail bodies or chat histories.
Keep at most 20 pending suggestions and 60 dated references for seven days. Keep delivery
keys for 30 days, up to 120 per member. Never remove a key while its offer can still be sent.
Expire a draft with its suggestion. Keep only the counters needed for a reset or settlement.
Keep an explicit opt-out until the user clears it. Use the existing timer to schedule the
earliest pending check. Update its due time and the affected records in one transaction.

Add the next contiguous migration and schema history entry. Leave migration 82 unchanged.
Use the [migration requirements](../src/backend/AGENTS.md#database-migrations) for each
released source schema, empty installs, failed upgrades, rollback and retry. Transfer the
member state when a local identity is adopted. Keep existing chats, pins, snoozes, edits,
access exclusions, daily use and routine IDs. No upgrade can activate additional sources.

**Permission checks.** Reuse the [host rules](../src/main/application-services.ts) at selection,
before a read, before a model request, on return, before display and on acceptance. Check
member, server, agent, provider account, allowed topics and current source permissions.
Mail and GitHub still require server administration access. If the primary becomes inaccessible,
pause it. Never silently choose another agent. If the chat is shared, use a private alert
without content. Show the details in the member's private list after checking access again.

Pause cancels queued work and prevents delivery. Resume checks current evidence. Removing a
source clears its pending work, drafts and derived facts. A provider change invalidates prior
context. Forget clears new data and turns off checks while keeping the day's counters.
Revocation and member removal clear the member's access and data under the existing rules.
Keep all work data on the host. Keep logs, exports and notifications free of private evidence
and secrets. Keep all previews under the existing notification policy.

**Protocol.** Keep `follow-ups-v1`, its events, the account preferences and their decoders
unchanged. Add a separate optional `proactive-assistance-v1` capability at the end of
[the V10 registry](../packages/contracts/src/team-protocol/current.ts). Use a read route and
a revision-checked change route. Scope them to the authenticated member. Include the current
usage, limits, source status, settings and visible offers. Validate item versions on actions.
Return a stale-write error and reload if another device made a change. Use a scoped change
event without private text. Hide new controls on older hosts. Keep the existing pause, topic,
source removal and forget actions effective from older clients. Keep the 60-day support window.

## Implementation order

Each stage builds on the previous one. Stages 1–3 are internal changes. Test the host
and all clients together in stage 4. Enable only the pilot in stage 5. Existing users keep
their current Proactivity settings until they choose a primary agent and confirm the change.

### 1. Establish a repeatable baseline

- Compare the current branch with the base commit for the files above. Run the existing
  follow-up scripts below one at a time. Record results with a fixed clock and synthetic data.
- Fix the reply fixture in [follow-up-sources-e2e.ts](../scripts/follow-up-sources-e2e.ts).
  Its IMAP search returns a matching UID, but the reply has no parent header.
  [findReplies](../src/main/email/email-read.ts) now verifies the header. Supply an exact
  `In-Reply-To` or `References` value when the test requests headers. Add an unrelated reply
  with a similar ID that must stay pending. Keep the production check intact.
- Add a real-service E2E script under `scripts/` with a controlled clock, synthetic mailbox,
  temporary SQLite database and recording provider adapter. Count every start, including
  attempts with no answer. Record size, result, delivery count and reason for a skipped call.
  Write only counts and synthetic case names to `.openbot-build/proactive-assistance/report.json`.

**Exit check.** The current behavior is repeatable with no paid requests. The existing
74 follow-up and 24 message checks passed on the base commit. The source script failed at
line 115. All five source checks passed with the header added in memory during planning.

### 2. Save work and control spending

- Implement the host record, expiry, reservations and stable work keys in
  [the follow-up backend](../src/backend/follow-ups/). Inject the clock and usage reader.
  Wire the request accounting in [AgentService](../src/backend/agent-service.ts).
- Keep synchronous transactions short. Use the existing Effect runtime, cancellation, timer
  and provider slots. Settle or retain reservations on failure and shutdown. Store the reason
  for deferral. No new long-running process is needed.
- Extend the E2E provider to report cumulative, duplicate, delayed, partial and missing usage.
  Include two simultaneous events that compete for the last part of a user-set allowance.

**Exit check.** A crash cannot repeat a request or reset a chosen limit. Without a user or
provider limit, a fifth and a thirteenth independent decision can still receive a review in
the new mode. A model overrun cannot trigger a fallback call. An idle week costs zero calls.

### 3. Deliver both first-release cases

- Extend [the mail check](../src/main/email/email-service.ts) with trusted sender and thread
  metadata for matching on the host. The current text contains a name, subject and body.
  Keep the sender address out of the model input unless the user authorized that use.
- Implement the train conflict first. Use the host's time checks and the user's two original
  messages. Verify that a different Friday, city, traveller or time zone cannot produce a
  false conflict. Reuse this flow for one pending plan and one verified email approval.
  Read the latest state before review and again before display. Store the result and an expiry.
  Reuse the private post and notification paths in `FollowUps`. A message from the agent
  about a plan must never start another automatic review.
- Add a recovery check for the interval between a successful chat write and a saved delivery
  receipt. Route a direct answer to the same current plan. Acceptance opens normal agent work
  only after a fresh access check. A reply such as “yes” cannot authorize a different offer.

**Exit check.** The train case works without an app connection, deadline or manual routine.
The Q-184 scenario requires at most one chat review and one mail review over
the whole case, with no paid composition step. Repeat the same approval ten times and get one
offer. An already answered, cancelled, ambiguous or stale case gets none.

### 4. Connect the host and clients

| Surface | Work |
|---|---|
| Team API and shared client | Add bounded request and response codecs beside [follow-ups-v1](../packages/contracts/src/team-protocol/follow-ups-v1.ts). Register optional routes and events. Implement the host checks beside [route-follow-ups.ts](../src/main/team-api/route-follow-ups.ts) and client calls in [team-client](../packages/team-client/src/follow-ups.ts). |
| Desktop and joined servers | Add scoped [IPC endpoints](../packages/contracts/src/ipc-endpoints.ts), local and remote [handlers](../src/main/ipc/agent-handlers.ts), [preload](../src/preload/index.ts) decoders, the [preview mock](../src/renderer/src/preview/mock-openbot.ts) and [desktop adapter](../src/renderer/src/features/follow-ups/desktop-follow-ups.ts). Preserve sender validation. |
| Desktop and web UI | Reuse [shared controls](../packages/ui/src/features/follow-ups/) and the [follow-up controller](../src/renderer/src/features/follow-ups/FollowUps.tsx). Add capability checks in [web-runtime.ts](../src/renderer/src/features/web-client/web-runtime.ts) and [web-host-connections.ts](../src/renderer/src/features/web-client/web-host-connections.ts). Check the 380 px window. |
| Native mobile | Extend [use-follow-ups.ts](../apps/mobile/src/features/servers/model/use-follow-ups.ts), [the forms](../apps/mobile/src/features/servers/components/follow-up-forms.tsx) and [the screen](../apps/mobile/src/features/servers/screens/follow-ups-screen.tsx). A notification opens the right server and private offer after authentication. |

Keep the main switch, primary agent, alert frequency and sources together in Settings > Proactivity.
Use the existing topic controls. Put spending controls, quiet hours, feedback and deletion under details.
Show the last successful check, the next check if known, and why work is paused. Show the
provider, actual use, pending estimates and any chosen limit with its reset time.
Keep existing exclusions on upgrade. Confirm any new source or change of model access.

List overlapping **Check in on its own** routines by ID and schedule. The current switch
recognizes the exact instruction text. It can miss [an edited routine](https://github.com/openbot-hub/openbot/issues/32976).
Never guess ownership from a name or silently disable a shared routine. Let an authorized user
pause or resume a specific routine in Routines. Warn if independent checks remain active.

**Exit check.** A user can select, change, pause and restore the primary agent on each client.
Old clients can still pause the server. An old host shows only existing functions.
Disconnecting a device cannot undo a later change from another device.

### 5. Pilot and release

Run the cases below first with synthetic sources and a recording adapter. Then invite users
to try the mode on one server. Begin with a private list and notifications off. Keep the
user's spending controls. Do not run a second reviewer for comparison. Let each user enable alerts.

| Case | Required result |
|---|---|
| 24 hours with no changes, acknowledgements only, or an unchanged GitHub status | Zero model starts and zero offers. |
| Ten changes to the same plan in one minute | One ordered review at most. A final cancellation suppresses the offer. |
| No deadline, change of date, earlier reply, unrelated sender, wrong quote or malicious email | Only the matching current event can produce an offer. No external action. |
| Busy morning with unrelated chats, then a confirmed approval | Review the approval when it arrives. A recent message can delay delivery. The review can still run. |
| Same decision arrives on three clients, then one missing fact is found | One short review, at most one focused investigation and no extra composition or delivery call. |
| Provider account near its limit, then a reset | Defer optional work. Recheck only current evidence after the reset. Keep user requests first. |
| Prompt too large, non-English text, missing usage, provider limit, invalid result or timeout | Respect any chosen limits and show an accurate status. No silent escalation or immediate retry. |
| A user repeats a plan, asks about a possible delay and then changes the meeting | Keep the draft and its snooze time until the confirmed change. Do not review a repeated fact. |
| Two meetings start before one arrival | Check the earliest conflict first. Send only the relevant statements and the time difference when there is no other work to review. |
| A user replies “No thanks” to one suggestion | Slow that type and keep the draft. Exclude the draft from the reply instructions. Ignore an ambiguous refusal. Keep the reply when another review finishes. |
| A busy day with useful replies, ignored suggestions and a new conflict | No daily message limit. Useful replies shorten the wait. Silence slows delivery. A conflict can arrive sooner within alert hours. |
| Reboot, simultaneous clients, repeated events, rollback of the clock or change of local day | No duplicate offer, second spending allowance or lost pending decision. |
| Pause, snooze, dismiss, hide agent, remove source, revoke access, switch provider or delete data during review | Discard stale results. Resume, undo or reconnect cannot restore deleted facts. |
| Shared chat, separate members, two servers or old client | No content leaks. Enforce any member and owner limits on the host. A disconnected host applies the latest settings when it reconnects. |

Run these commands separately when the corresponding code changes.

- `bun scripts/proactive-follow-ups-e2e.ts`
- `bun scripts/proactive-messages-e2e.ts`
- `bun scripts/follow-up-sources-e2e.ts`
- `bun scripts/proactive-assistance-e2e.ts` for the queue, delivery, feedback and cost checks
- `bun scripts/memory-review-e2e.ts` for the agent service and test provider
- `bun scripts/web-multi-host-sync-e2e.ts` for selection and changes on separate web hosts
- `bun run test:team-api-routes`, `bun run test:team-protocol-v10` and `bun run test:team-legacy-clients`
  for the host and mixed-version cases

Run the required migration, preload and secret-redaction checks for the changed boundaries.
Lint only changed files. Use the relevant project type checks one at a time. Leave broad checks
and mobile type validation to CI. Do not add a new CI job.

**Proposed release criteria**

- **Usefulness.** Ask pilot users to rate offers as useful or unhelpful. Collect at least
  50 ratings from at least 10 users. Aim for 70% useful. Report unanswered offers separately.
- **Coverage.** Keep a fixed set of positive and negative examples. Include corrections,
  false matches and more than one language. Require every critical example to pass. Miss at
  most one positive case in ten. Count false alerts separately. Sending nothing cannot pass.
- **Cost.** Compare total background tokens per useful result at the same coverage on the
  same cases. Count every start, including failures and work that produced no alert. Track
  repeated reviews of unchanged facts, duplicate investigations and model calls used only to
  deliver a prepared result. Require zero for all three. Report total use and the most expensive
  cases by provider. Report missing usage separately. Use voluntary reports with no private text.

Hold rollout on any privacy failure, unapproved action, duplicate delivery, missed explicit
reminder, uncontrolled repeat calls or failure to enforce a user-set limit.
The host can suspend the new mode, cancel pending work and preserve records without
reversing a migration. Keep existing
reminders available. Never start the old and new checks together during recovery.

Before release, update [privacy information](../PRIVACY.md), [agent behavior](../docs/architecture/agents.md)
and [localized text](../docs/i18n.md). Add desktop and mobile release notes. State that a joined
server must also be updated. No new content storage on the account service or Signal is needed.

### 6. Expand only after the pilot

1. Add read-only calendar changes and meeting preparation. Match attendees and project IDs
   with the selected mail and chat sources. Check cancellations and time-zone changes.
   If the user permits it, use [local memory search](../src/backend/agent-memory-store.ts)
   to retrieve up to two relevant facts from the same private agent. Check their source,
   access and age. Include only facts that change the brief. Do not start a memory review.
2. Add approved summaries from other agents on the same host. Each source agent checks its
   own permissions. Share only allowed facts with the primary agent. Never give it general
   access to another agent's memory. Do not start a model call for each agent.
3. Offer routine suggestions from repeated accepted work. Then add user-approved web checks
   for specific products or public updates. Apply the same spending controls. Show separate service
   charges before activation. Never send a private identifier to a website without permission.
4. Before expanding to large teams, check several members on one metered account. Reserve
   against any owner and member limits in the same transaction. An exhausted shared limit
   stops background work for its users. Keep interactive work available.

For each addition, repeat the idle, access, cost and usefulness checks. Remove a source from
the pilot if it increases interruptions without increasing useful results.
