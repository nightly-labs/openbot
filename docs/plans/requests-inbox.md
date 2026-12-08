# Requests inbox: plan

Status: plan only. No product code changes yet. Written 2026-12-05.

## 1. Goal

Show one card above the chat composer. The card holds everything that an agent waits on from the
user: questions, decisions, approvals, browser takeovers, steps outside the app, notices and access
requests. The user answers all of them from one place, with few keystrokes. The card scrolls. It
does not cover the thread. Raising an ask does not stop the agent's reply.

Reference: Capy 0.11.0 (one card, Done or self-close, digits and arrows, batch send, dismiss with
undo, reopen, agent withdraw).

## 2. What exists today

Checked in this worktree:

| Area | Fact | Where |
| --- | --- | --- |
| Thread rows | The approval card and the attention slot (question, browser takeover, location) are rows at the end of the virtual thread list, not above the composer. | `packages/ui/src/features/conversation/threads/AgentThreadView.tsx:1117-1134`, `src/renderer/src/features/conversation/ConversationThread.tsx:237-251` |
| Composer stack | The composer already has a stack of cards above it (`ComposerStackCard`, opens with a grid-row transition). The failed-turn notice uses it. | `packages/ui/src/features/conversation/ComposerStackCard.tsx`, `AgentThreadView.tsx:1155-1170` |
| One prompt per key | The renderer keeps one attention event per agent + thread. | `src/renderer/src/features/agents/agent-runtime-snapshot.ts:15-17,60-61` |
| Keyboard | Letters pick options (`toUpperCase().charCodeAt(0) - 65`); the letter after the last option focuses the custom answer; Enter goes on. No digits, no arrows, no Space. | `packages/ui/src/components/QuestionPromptBubble.tsx:307-329` |
| Composer answer | A question can take its answer from the composer (`registerComposerAnswer`). | `QuestionPromptBubble.tsx:305` |
| Backend state | Pending prompts, approvals and takeovers are in memory (`#prompts`, `#approvals`, `#takeovers`). The thread keeps a `questionPrompt` message; its `resolution` is written when it closes. | `src/backend/agent/attention-registry.ts:149-167,3120-3155` |
| Lifecycle | A prompt expires at turn end (`clearForTurn`), after 10 minutes (`USER_ANSWER_LIMIT_MS`), or detaches so the turn goes on and a late answer goes to the agent later. A user message closes the prompts of that turn. There is no withdraw. | `attention-registry.ts:354,2558-2790` |
| Restart | Boot recovery sets each open `questionPrompt` to `expired`. | `src/backend/agent/boot-recovery.ts:447-470` |
| Tools | `ask_user` (1-3 questions, blocks), `ask_ui` (confirm card, blocks), `acknowledge_request` (plan card), `request_api_key`, `request_location`. | `src/backend/openbot-tools.ts:695-770`, router `src/backend/agent/openbot-tool-router.ts:1031-1066` |
| Wire | `pending-prompts-v1` lists open prompts (limit 200), questions only, no approvals. The runtime snapshot carries at most 4 attention items (`AGENT_RUNTIME_ATTENTION_LIMIT = 4`) with `attentionComplete`. | `packages/contracts/src/team-protocol/pending-prompts-v1.ts`, `packages/contracts/src/ipc-agent-runtime.ts:18` |
| Other desktop | Dynamic Island reads `attentionByAgent` and has a `review-attention` action. The sidebar shows waits through `threadWaitsOf`. `TasksPanel` shows approvals. | `src/renderer/src/features/dynamic-island/dynamic-island-bridge.tsx:10,68,113,150`, `src/renderer/src/features/sidebar/WorkspaceSidebar.tsx:216-218`, `src/renderer/src/features/tasks/TasksPanel.tsx:39-75` |
| Mobile | Approval cards render at the end of the message list. A question prompt has its own component and hook. | `apps/mobile/src/features/chat/components/chat-message-list.tsx:2374-2389`, `chat-question-prompt.tsx`, `use-question-prompt.ts` |
| Watch, widgets | Wait kinds are `approval`, `question`, `takeover`, and `phone` (open on the phone). | `apps/mobile/src/features/watch/model/watch-snapshot.ts:168-200`, `apps/mobile/src/features/widgets/model/widget-props.ts:146-163` |
| Bench tools | `dev:automation` (CDP snapshot, screenshot, click, type), `bench-fake-codex.ts` (fake Codex app server; it streams text and commands, but sends no user-input requests), `team-api-routes-e2e.ts`. | `scripts/dev-automation/`, `scripts/team-api-routes-e2e.ts` |

## 3. Data model

### 3.1 Kinds

| Kind | Source | Blocks a provider call | Closes with |
| --- | --- | --- | --- |
| `question` | `ask_user`, `ask_ui` choice/form, MCP elicitation, provider `requestUserInput`, new `raise_request` | yes for today's tools, no for `raise_request` | answer, skip |
| `approval` | provider approvals, hosted-site approvals, media and credits holds, NEAR payments | yes | accept, decline |
| `takeover` | browser takeover, location | yes | done, cancel |
| `access` | `request_api_key`, vault requests, new `raise_request` with `kind: "access"` | yes for today's tools | saved (the value never goes into the row), skip |
| `step` | new `raise_request` with `kind: "step"`: a step outside the app, with an `https` link | no | Done by the user, `complete_request` by the agent |
| `notice` | new `raise_request` with `kind: "notice"` | no | Got it (acknowledge) |

### 3.2 States

`open`, `answered`, `done`, `dismissed`, `withdrawn`, `expired`.

| Transition | Who can do it |
| --- | --- |
| `open` -> `answered` | A person who can answer. Approvals and `access`: owner or admin, as today (`ApprovalResponder`, `request_api_key` rule). Questions: as today (`PromptResponder`). |
| `open` -> `done` | The user (Done), or the agent (`complete_request`, after it sees the step done). |
| `open` -> `dismissed` | The user. For a blocking item, dismiss = skip (the provider gets `skipped`). Undo window: 5 s, before the host sends anything to the agent. |
| `dismissed` -> `open` (reopen) | The user, for 24 h. A non-blocking item opens again. A blocking item cannot wait again (its provider call has ended), so reopen makes a new non-blocking `question` with the same text, and its answer goes to the agent as a late answer. |
| `open` -> `withdrawn` | The agent (`withdraw_request`), or the host when the source call is cancelled (`cancelRequest`). |
| `open` -> `expired` | The host: turn end, time limit, restart, for blocking items only (today's rules stay). Non-blocking items do not expire at turn end. They expire after 7 days. |

### 3.3 Persistence

SQLite is the source of truth.

- Blocking items stay in memory, as today. Their history stays in the thread as the `questionPrompt`
  message. A provider call cannot survive a restart, so boot recovery keeps marking them `expired`.
  The inbox shows them from a projection of `AttentionRegistry`. No row per approval: approvals are
  frequent, and the 17 GB user database (src/backend/AGENTS.md, Large tables) needs no new write
  load.
- Non-blocking items (`raise_request`) get a new table, so they survive a restart and a provider
  switch (the agent keeps its thread and identity):

  ```
  agent_requests(
    id TEXT PRIMARY KEY,
    agent_id TEXT NOT NULL,
    thread_id TEXT NOT NULL,
    turn_id TEXT,
    message_id TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('question','step','notice','access')),
    state TEXT NOT NULL CHECK (state IN ('open','answered','done','dismissed','withdrawn','expired')),
    payload_json TEXT NOT NULL,
    link_url TEXT,
    agent_watches INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    closed_at INTEGER,
    closed_by TEXT
  )
  partial index on (agent_id, thread_id) WHERE state = 'open'
  ```

- Migration: the next contiguous version after `0074-channel-work-indexes` (or after the newest one
  at merge time). New table only, no change to a large table. Needs: data-preservation fixtures for
  every released schema through `released-schema-upgrade-migration.test.ts`, failure, rollback,
  retry, downgrade, missing-version, foreign-key and integrity cases, the schema history entry, and a
  focused migration test. A release before the migration does not read the table (a downgrade keeps
  the rows).
- `payload_json` is bounded (`INPUT_LIMITS`). An `access` row keeps only the key name and scope,
  never a value. Delete rows with the agent, as the other agent tables do.

### 3.4 Agent tools

Add to `src/backend/openbot-tools.ts`, route in `openbot-tool-router.ts`, guidance in
`tool-guidance.ts`:

| Tool | Input | Result |
| --- | --- | --- |
| `raise_request` | `kind` (`question`, `step`, `notice`, `access`), `title`, `body?`, `link?` (`https` only), `options?`, `multiSelect?`, `watch?` (`true`: the agent checks completion itself) | `{"requestId"}` at once. The turn goes on. |
| `withdraw_request` | `requestId`, `reason?` | `{"status":"withdrawn"}` or `{"status":"closed"}` |
| `complete_request` | `requestId`, `note?` | `{"status":"done"}` |
| `list_requests` | none | the open requests of this agent |

The answer, Done or dismiss of a non-blocking item goes to the agent as a message in its thread. Use
the late-answer path of detached prompts (`LateAnswerTarget`, `#detachPrompt`). Not confirmed: how
the late answer reaches each provider; I read only `attention-registry.ts`, not the delivery code.

`ask_user`, `ask_ui` and `request_api_key` keep their blocking contract. Agents and prompt
guidance already depend on it.

## 4. Wire

### 4.1 Capability

- Add `agent-requests-v1` at the end of `TEAM_CAPABILITY_REGISTRY`
  (`packages/contracts/src/team-protocol/current.ts`) with `V10` placement. The protocol 9 and older
  lists are full and frozen; protocol 10 has room.
- New file `packages/contracts/src/team-protocol/agent-requests-v1.ts`: capability, routes, codecs,
  limits, host and client fixtures.

### 4.2 Routes

| Route | Body | Result |
| --- | --- | --- |
| `/v1/agent-requests/list` | `{ agentId?, threadId? }` | `{ requests: [...] }`: open items of all kinds (blocking from the registry, non-blocking from SQLite) plus items closed in the last 24 h for reopen. Only agents that the member can see (same filter as `route-pending-prompts.ts`). Limit 200 and the runtime snapshot byte limit. |
| `/v1/agent-requests/respond` | `{ items: [{ requestId, action: "answer" \| "done" \| "dismiss" \| "undo" \| "reopen", answers? }] }`, up to 20 | `{ results: [{ requestId, status \| error }] }`. Each item runs alone; one failure does not stop the others. Permission check per item. |

One optional event `agent-requests.changed` `{ agentId, threadId }` tells a client to list again.
Old clients ignore unknown optional events.

### 4.3 Support window (60 days)

| Peer | Result |
| --- | --- |
| Old client, new host | The host still sends today's prompt events, approval events, runtime snapshot and `pending-prompts-v1`. Old clients show today's cards for blocking items. For each `raise_request`, the host also writes a normal agent message (title, body, link). An old client shows it as text; the user answers in words, and the agent reads it. |
| New client, old host | No capability. The client shows the inbox only for blocking items that it gets today (slice 1 needs no host change). No Done, no reopen of non-blocking items, no withdraw. |
| Both new | Full inbox. |

The minimum app version does not move.

### 4.4 Joined servers

Ship each path in the same PR as its local path: host route in `src/main/team-api/`, the `remote`
branch of the IPC handler, the desktop with a joined server, the web client
(`src/renderer/src/features/web-client/`) and mobile. Gate each client on the capability. Nothing
here needs this computer, so nothing stays local.

### 4.5 Route test

Add an `agent-requests-v1` section to `scripts/team-api-routes-e2e.ts`:

- the host sends the capability to protocol 10 only (as the `pending-prompts-v1` check near line
  17653 does);
- list, then a batch respond of 3 items (1 question, 1 approval, 1 step), with a member who cannot
  approve: the approval fails, the other two pass;
- withdraw, complete, dismiss, undo, reopen; each one emits `agent-requests.changed`;
- a protocol 9 client sees the fallback message and no capability.

Also let CI run `test:team-protocol-v10` and `test:team-legacy-clients`.

## 5. UI

### 5.1 Desktop renderer and web client

- New shared component `packages/ui/src/features/conversation/requests/RequestsInbox.tsx`, inside
  `ComposerStackCard` in the composer stack. Data and actions come through props. The renderer adapter
  (`src/renderer/src/features/conversation/requests-inbox-*.ts`) builds the list from the turns
  store, the approvals and the new route. Special approval cards (media, credits hold, NEAR payment)
  stay as slot renderers (`approvalCard`).
- Remove the approval row and the attention row from the thread list. Resolved prompts stay in the
  thread as messages, as today.
- Layout: a header (count, "from 2 agents", collapse), then one row per item. The active item is open;
  the others are one line. The card has a maximum height (a new token, about 40% of the thread pane)
  and its own scroll. The thread keeps a bottom padding equal to the card height, so the last message
  stays visible. Not confirmed: that the composer stack already reserves that space.
- Scope: the card shows the items of the open conversation (one agent thread, or all agents in a
  channel). A footer line "3 more agents wait on you" moves to the next waiting agent.
- Interface text: new `requests.*` keys in `@openbot/i18n`.
- Links: open only `https` links through the existing external link path
  (`openExternalMessageUrl`). Do not change the navigation policy.

### 5.2 Keyboard map

Active when focus is in the card. Up arrow in an empty composer moves focus to the card. Esc moves it
back.

| Key | Action |
| --- | --- |
| Up / Down | move between options of the active item; past the first or last option, move to the item above or below |
| 1-9 | pick option n (toggle when `multiSelect`) |
| Space | pick the focused option |
| A-Z | pick option by letter, as today (kept for one release, then decide) |
| Enter | send the active item; in batch mode, stage it and open the next item; on the last item, send all |
| N or the Next button | skip to the next item; the item stays open |
| D | Done (step), Got it (notice) |
| Backspace | dismiss, with an Undo toast (Mod+Z also undoes) |
| Mod+Enter | send all staged answers now |

The custom answer field keeps its own keys (Enter or the send shortcut). An item has at most 5
options (`INPUT_LIMITS.promptOptions`, letters A-E), so N never picks an option. D is option 4 on a
question; D means Done only on a `step` or `notice` item, which has no options.

### 5.3 Batching

With 2 or more items, Enter stages an answer and opens the next item. A "Send 3 answers" button
sends all in one `respond` call. Each item shows its own result. An approval is never staged: it
sends at once, because the agent stops on it.

### 5.4 Dismiss, undo, reopen

Dismiss hides the row and shows a toast with Undo for 5 s. The host sends `skipped` to the agent only
after the window. A "Closed (n)" line at the end of the card lists the items closed in the last 24 h,
with Reopen.

### 5.5 Other desktop surfaces

- Sidebar badge and Dynamic Island: count open items of all kinds; `review-attention` opens the
  conversation and focuses the card.
- `TasksPanel`: no change in v1.

### 5.6 Mobile (`apps/mobile`)

- A native card above `chat-composer.tsx`, with HeroUI Native and `Typography`, a bounded height and
  a `ScrollView`. Reuse `use-question-prompt.ts` and `ChatApprovalCard`.
- Swipe to dismiss, with an Undo snackbar. Tap a step link to open it, then Done.
- JavaScript only: no new runtime version, so it can go over the air. Gate on the capability.
- Notes in `apps/mobile/changelog.d/<branch>.md`.

### 5.7 Watch and widgets

- v1: show `step`, `notice` and `access` as the `phone` wait (open on the phone), so the watch and
  widget native code does not change. Not confirmed: that the Swift and Kotlin decoders accept the
  `phone` reason with a new text; I did not read the native watch code.
- Later: a Done action on the watch for `step`. This needs a native build.

### 5.8 100 agents

- The card shows only the open conversation's items; at most 20 rows render, then "Show more".
- The cross-agent count comes from the list route (limit 200), not from the runtime snapshot (limit 4
  items).
- One `agent-requests.changed` event per change; the client lists only that agent and thread.

## 6. Benchmark plan

### 6.1 Scripts and tools

| Script | Tool | Measures |
| --- | --- | --- |
| `scripts/requests-inbox-bench.ts` (new) | `dev:automation` CDP client (`scripts/dev-automation/cdp-client.ts`) on a named dev instance, fake provider from `bench-fake-codex.ts` | actions, keystrokes, time to find, render time, thread not covered |
| `scripts/requests-inbox-team-api-e2e.ts` (new) | Team API client, as in `scripts/team-api-routes-e2e.ts` | withdraw latency on the wire, batch respond, reopen, protocol 9 fallback |

`bench-fake-codex.ts` needs a new `asks` scenario: the fake app server sends a scripted list of
requests (`item/tool/call` for `openbot.ask_user` and `openbot.raise_request`, and one command
approval) at fixed points of the stream, and keeps the stream going.

### 6.2 Scenario

Two fake agents, A and B. The user is on a third agent C.

1. A asks a question with 3 options (`ask_user`).
2. A asks a command approval.
3. B asks a step outside the app with a link. Before: `ask_ui` confirm card with a Done button.
   After: `raise_request` `kind: "step"`.

### 6.3 Measures

| Measure | How |
| --- | --- |
| Actions to answer all 3 | A fixed shortest path for each UI, written in the script. Count clicks, keystrokes, focus changes and agent switches separately. |
| Time to find a waiting ask | From the last ask event to the first row visible and focused (CDP accessibility snapshot wait, no sleep). Also the number of actions from agent C. |
| Withdraw latency | Agent B withdraws (after: `withdraw_request`; before: cancel the turn, which expires the prompt). Time from the tool call to the row gone in the DOM (desktop) and in the list route (Team API). |
| Reopen | Actions and time from dismiss to the item open again. Before: not possible; record `null` and the workaround (type a message). |
| Agent reply not cut | The fake stream keeps sending text after each ask; count text deltas shown after the ask. |
| Thread not covered | The last message rectangle does not meet the card rectangle, with 1 and with 10 items. |
| Render cost | 100 agents with 1 open item each: long tasks and render time with `render-metrics.ts`. |

Run each measure 5 times; report the median and the spread (`bench-stats.ts`).

### 6.4 Before and after

- Before: run `bun scripts/requests-inbox-bench.ts --label=before` on the commit before slice 1.
  Write `.openbot-build/requests-inbox/before/report.json` and screenshots. The report keeps the
  commit SHA.
- After: run `--label=after` after each UI slice; write
  `.openbot-build/requests-inbox/after/report.json`.
- `--compare` writes `.openbot-build/requests-inbox/compare.json` (before, after, change per measure).
- Team API: `.openbot-build/requests-inbox/team-api/report.json`.

Targets (to confirm with the developer): actions to answer all 3 at most half of before; time to find
under 1 s from agent C; withdraw under 500 ms on desktop.

## 7. Slices

Each slice is one PR, ships alone, and has its notes in `changelog.d/<branch>.md`.

| # | Slice | Surfaces | Risks |
| --- | --- | --- | --- |
| 0 | Bench harness: `asks` scenario in the fake provider, `requests-inbox-bench.ts`, before report | scripts | Fake provider fidelity; must land before slice 1 |
| 1 | Inbox card for today's blocking items above the composer; rows leave the thread list; digits, Space, arrows, letters kept | desktop, web client, desktop with a joined server, `packages/ui`, Storybook | Special approval cards; focus fights with the composer; IME input |
| 2 | Mobile card for today's blocking items above the composer | mobile (OTA) | Keyboard and safe area; long approvals |
| 3 | Batch, Next, dismiss with undo, local reopen of hidden items | desktop, web, mobile | Undo window vs. agent deadline |
| 4 | `agent_requests` table, `raise_request`, `withdraw_request`, `complete_request`, `list_requests`; fallback message on every surface | backend, migration, tools | Migration fixtures; agent prompt size; late answer delivery |
| 5 | `agent-requests-v1` capability, list and respond routes, event; step, notice, access rows with Done, withdraw, reopen on all clients | contracts, `src/main/team-api`, IPC `remote` branch, desktop, web, mobile, `mock-openbot.ts` | Wire contract; per-item permissions |
| 6 | Sidebar, Dynamic Island, watch and widget counts; `phone` wait for new kinds | desktop, mobile, watch, widgets | Native decoders |
| 7 | After report and `docs/architecture/agents.md` update | docs, scripts | None |

Slices 4 and 5 can merge into one PR if the developer wants no period with fallback messages only.

## 8. Out of scope

- Changing `ask_user` or `ask_ui` to non-blocking.
- One inbox across all servers.
- A Done action on the watch (needs a native build).
- iPad hardware keyboard shortcuts.
- OAuth sign-in flows inside an `access` request.
- Push notification changes. Not confirmed: whether the question push path fires for a non-blocking
  request; I did not read `apps/mobile/src/features/push-notifications/`.

## 9. Open decisions

1. Persist only non-blocking requests (this plan) or mirror every blocking item into SQLite too.
2. Digits and letters together, or digits only after one release.
3. The key that moves focus from the composer to the card (Up in an empty composer may conflict with
   an existing "edit last message" key; not checked).
4. Dismiss of an approval: hide on this device only, or decline.
5. Card scope: this conversation only, or all agents of the server.
6. Undo window (5 s) and the reopen window (24 h); expiry of non-blocking items (7 days).
7. Benchmark targets in 6.4.
