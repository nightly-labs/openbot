# Sync engine (`sync-v1`)

A joined-server client keeps a live copy of host data. The host sends only what changed for that
viewer. Writes still use the existing Team API routes. The host stays the source of truth; the
client copy is a view in memory. The desktop, web and browser extension clients do not save the
copy. Exception: the mobile app saves the `[key, version]` pairs of its collections and the log
windows of its cached chats, with their cursors, in its encrypted workspace cache
(`apps/mobile/src/features/workspace/model/workspace-cache.ts`). At a cold start it sends them as
`have` and `after`, and the host sends only the difference. Sign-out, session expiry and server
removal delete them with the cache.

There are two kinds of sync data:

- A **collection** is a keyed set of rows, for example the channel list. The client sends the
  `[key, version]` pairs that it holds, and the host sends the difference.
- A **log** is an ordered list that can be long, for example the messages of a chat. The client
  holds a window of the newest rows and the older pages that it loaded. The host sends the changes
  after a cursor.

## Names

A name has a base and an optional parameter: `<base>` or `<base>:<param>`.

- The base is `<name>.v<N>`, for example `channels.v1` or `agent-messages.v1`. It matches
  `^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*$` and has at most 64 characters.
- The parameter selects one owner, for example an agent ID: `routines.v1:agent-1f…`. It matches
  `^[A-Za-z0-9_-]{1,128}$`.
- A base is either global (no parameter) or scoped (a parameter is necessary). A name of the wrong
  form gets `sync-unavailable`.

`parseSyncName` and `syncName` in `packages/contracts/src/team-protocol/sync-v1.ts` read and make
names. A change to the row shape of a released base is a new base (`<name>.v2`). The host serves
both bases while a client in the support window reads the old one.

## Wire

The messages go on the ordered `events` WebRTC channel, in the same `event-control` frames as
`agent-event-scope`. On a direct WebSocket they are plain JSON text messages. The codecs are in
`sync-v1.ts`. Each decoder ignores unknown fields. Each new field must be optional, so that an
older peer can decode the message. A change that an older peer cannot decode needs a new
capability (`sync-v2`).

### Collections

| Direction | Message | Use |
| --- | --- | --- |
| client → host | `sync-subscribe {collection, have, more}` | `have` is the list of `[key, version]` that the client holds. `more: true` on each chunk but the last. |
| client → host | `sync-unsubscribe {collection}` | Stop the pushes. Also for a log. |
| client → host | `sync-barrier {id}` | Ask for an answer after all pending changes. |
| host → client | `sync-changes {collection, upserts, deletes, synced}` | `synced: true` on the last chunk of a diff. |
| host → client | `sync-barrier {id}` | All changes before the barrier were sent. |
| host → client | `sync-unavailable {collection}` | The host does not serve this name to this viewer. Use HTTP. Also for a log. |

The version is the first 16 base64url characters of the SHA-256 of the row JSON. A client never
makes a version.

### Logs

| Direction | Message | Use |
| --- | --- | --- |
| client → host | `sync-log-subscribe {log, after, limit}` | `after` is the last cursor that the client got, or `null`. `limit` is the size of the first window. |
| client → host | `sync-log-older {log, id, before, limit}` | Ask for the page before the `before` cursor. |
| host → client | `sync-log-changes {log, rows, deletes, cursor, reset, olderCursor, synced, references?, meta?}` | With `reset: true` (on the first chunk) the client drops its rows and keeps these (the newest window). Without it, the client applies the rows and deletes. Each chunk has `cursor` and `olderCursor`. `synced: true` on the last chunk. `meta` is only on the last chunk, only with `sync-log-meta-v1` (see [Inline page meta](#inline-page-meta-sync-log-meta-v1)). |
| host → client | `sync-log-page {log, id, rows, olderCursor, done, references?}` | The answer to `sync-log-older`. `done: true` on the last chunk. `olderCursor: null` means no older rows. |

A log row is `{key, order, value}`. `order` is a string that the host makes; the client sorts by
`order`, then by `key`. A row can move: an update can change its `order`. The cursor is opaque to
the client. The host answers `reset` when it cannot resume from a cursor, for example after a
restore or when the cursor is too old. Streaming text is not in the log: it stays on the existing
delta events, and the full row comes through the log when it is written.

A change after the cursor that is older than the oldest row that the client holds is still sent.
The client keeps it only when it holds that key, so older loaded rows do not go stale.

`references` is an optional list of `{key, value}`: rows that a row of the message refers to but
that are not in the log window, for example the target of a quoted reply. The host sends them
before the rows. The client keeps them in a side map (`SyncLog.references()`), not in `rows()`.
A later row or delete with the same key changes or removes the entry, also when the row is older
than the window. A reset, `sync-unavailable` or a failure clears the map.

`SYNC_LIMITS` sets the bounds: 1,000 entries and 192 KiB in each chunk, 50,000 keys in a
collection, 200 rows in a log window or page, 128 characters in a key, 1,024 characters in a log
cursor (enough for the HTTP conversation page cursor), and 1 MiB of JSON in a row or a log `meta`.
A row or a `meta` that is larger than a chunk goes in its own chunk; the `meta` goes in the last
chunk. Both fit in the 2 MiB WebRTC JSON frame.

## Host

`src/main/team-api/sync-hub.ts` (`SyncHub`) is generic. A host collection or log is registered by
its base.

```ts
interface SyncHostCollection<Viewer> {
  readonly name: string;
  readonly scoped: boolean;
  read(viewer: Viewer, param: string | null): MaybePromise<Iterable<readonly [string, unknown]> | null>;
  readKeys?(viewer: Viewer, param: string | null, keys: readonly string[]): MaybePromise<Iterable<readonly [string, unknown | null]> | null>;
}

interface SyncHostLog<Viewer> {
  readonly name: string;
  latest(viewer: Viewer, param: string, limit: number): MaybePromise<SyncLogPage | null>;
  since(viewer: Viewer, param: string, cursor: string): MaybePromise<SyncLogDiff | "reset" | null>;
  older(viewer: Viewer, param: string, before: string, limit: number): MaybePromise<SyncLogPage | null>;
}
```

`null` means that the viewer cannot read it: the hub sends `sync-unavailable`. A key that
`readKeys` does not return is gone for this viewer, and the hub sends a delete for it.

1. On `sync-subscribe`, the hub reads the full view for the viewer and diffs it with `have`.
   Upserts are new or changed keys. Deletes are only keys in `have` that are not in the view, so a
   client never learns the key of a row that it cannot see. The subscribes that arrive in one
   turn of the event loop share one read for each viewer key (the shared key for a `shared`
   collection or log). A `changed`, `changedLog`,
   `changedAll` or `flush` starts a new shared read, so a later subscribe never gets a view from
   before the change.
2. `changed(name, keys?)` marks a collection. `name` can be a base (all parameters) or a full name.
   With `keys` and a `readKeys`, the hub reads only those keys. Otherwise it reads the full view.
   The hub reads in a microtask, once for each viewer key, diffs with the ledger, and pushes the
   difference. An empty diff sends nothing. In one flush, the hub gets the viewer of a connection
   once, encodes each message to JSON once, and sends the same text to each connection that gets
   the same change.
3. `changedLog(name)` marks a log. For each subscriber, the hub calls `since` with the cursor that
   it sent last and pushes the result. When `since` answers `reset`, the hub sends the latest
   window with the `limit` of the subscribe, not the maximum window. The subscribers with the same
   viewer key and limit share one `latest` read in a flush or in one turn of subscribes.
4. Reads can be asynchronous. The hub runs the work of one connection in order, and a barrier
   answers only after the work that came before it.
5. A read error sends `sync-unavailable` and drops the ledger.
6. A slow client cannot make the host keep an unlimited queue. The transport gives the bytes that
   wait to be sent (`bufferedAmount`). The hub reads it when a queued task of the connection starts,
   not between the chunks of one response, so a large response to a fast client is not stopped
   before the socket can send it. When 4 MiB or more wait, the hub holds the live pushes of the
   connection: it keeps the changed keys and does not move the versions or the log cursor. It
   reads `bufferedAmount` again every 100 ms and sends the held changes when less than 4 MiB wait.
   When 16 MiB or more wait, the hub also holds a subscribe, an older page and a barrier answer
   until a check finds less than 16 MiB. Thus the output of an earlier task in the same turn does
   not stop a fast client. Each check compares `bufferedAmount` with the value at the previous
   check. When 16 MiB or more wait and the value did not decrease in 100 ms, the socket made no
   drain progress: the hub stops the work of that connection and the host closes the socket
   (WebSocket close 1008, "Sync client is too slow"). A socket that sends a large response slowly
   but makes progress stays open. The client connects again and subscribes with its versions, so
   it gets only the diff. A barrier sends the held changes before its answer.

The host collections read the row key directly from the encoded wire row (`id`, `agentId` for
`conversation-reads.v1`, `snapshot` for a snapshot) and check it with `isSyncKey`. The message logs
read `id`, and a channel row takes its order from `sequence`, which must be an integer. The host
does not decode its own rows again with the spec decoder. `test:sync` and `test:sync-log` check
that the wire key is the key of the decoded row.
`TeamApiServer` marks the changes of an agent event, then calls `flush` one time before it
broadcasts the event, such as `channels-changed`. Thus a client that reloads on that event reads a
current copy. The events
`channels-changed`, `workflows-changed` and `crm-changed` mark only their keys: the `channelId`,
the `workflowId`, and the customer IDs of the CRM change. The CRM IDs go from the CRM to the hub
inside the host process; the `crm-changed` wire event does not change. A CRM change that has no
customer IDs (an agent proposal) marks nothing. A change that can touch all customers (settings,
a source sync, a tag or status delete, private fields, agent access) marks the full collection. An agent, access
or hidden-agent change marks all collections and logs, because these change what a viewer sees.
The ledger is lost when the connection closes; the client subscribes again and gets the diff.

The host refuses a sync message from a connection that did not declare `sync-v1` (close 1003), and
a malformed message (close 1003).

## Client

`packages/team-client/src/sync-client.ts` (`createSyncClient`) owns the copy.

- `collection(spec, param?, {initial?})` returns a handle: `status()`, `values()` (sorted by
  `spec.compare`), `entries()` (each key with its version and row), `get(key)`,
  `subscribe(listener)` and `mutate(...)`. Status is `idle`, `syncing`, `synced`, `stale` or
  `unavailable`.
- `log(spec, param, {limit, maxRows?, initial?})` returns a handle: `status()`, `rows()` (sorted by `order`,
  then key), `hasOlder()`, `loadOlder(limit)`, `checkpoint()`, `subscribe(listener)` and
  `mutate(...)`. `checkpoint()` returns the rows, references and cursors only when the handle is
  `synced` and has a cursor.
- `initial` puts saved entries or a saved log checkpoint into the new handle. The client checks
  them first and starts empty when they are not valid. The handle shows them, stays `idle` until
  the host answers, and sends them as `have` or `after`. Only mobile passes `initial`.
- `maxRows` sets the largest log window. When a diff makes the log hold more rows than `maxRows`,
  the client sends `sync-log-subscribe {after: null, limit}` in the background. The handle stays
  `synced` and keeps its rows until the reset arrives, and the reset then replaces the rows. The
  client does not open a new window after `loadOlder`, or while an older page or a new window loads.
- `release(name)` unsubscribes from one name and frees its handle.
- `resubscribe()` subscribes each handle again: a collection sends `have`, a log sends `after`.
  Call it when the connection is online, and after an event reset.
- `pause()` sets each live handle to `stale` when the connection goes offline. The rows stay.
- `mutate({key, apply, run})` shows `apply` at once as an overlay, runs the write, waits for a
  barrier, then removes the overlay. If `run` fails, the overlay goes and the old row comes back.
  The barrier makes sure that the confirmed row is in the copy before the overlay goes, so the row
  does not flash back to the old value.
- The desktop and web clients do not call `mutate`. Their optimistic overlays stay in the renderer
  (`src/renderer/src/queue-optimistic.ts`, `src/renderer/src/features/crm/crm-optimistic.ts`,
  and the reaction and read-state overlays), because one overlay serves this computer, a joined
  server and the web client. Use `mutate` only in a client that owns its overlay.
- A row that does not decode, or a key that does not match its row, sets the handle to
  `unavailable` and unsubscribes. The caller then uses HTTP.

### Chunks of an old subscription

A batch can have more than one chunk. The host sends all chunks of one batch in one synchronous
loop through the queue of the connection, so they are together on the wire. When the client
subscribes again while a batch arrives, the last chunks of the old batch can come after the new
subscribe. `subscribe` clears the partial batch, so these chunks start a new partial batch, and it
commits on the chunk with `synced: true`. The client does not drop them:

- `sync-v1` has no subscription ID, and a protocol change needs the support window.
- A barrier cannot mark the start of the new answer. The hub answers `sync-barrier` after the next
  flush (`setImmediate`), but queues the answer of a subscribe at once. Thus a barrier that the
  client sends before the subscribe can come after the answer.
- The desktop and the web client call `resubscribe()` on a new transport without `pause()`. A rule
  that drops the chunks after a subscribe would then drop the answer, and the handle would stay
  `syncing`.

The old chunks do no harm in almost all cases. The host answers the new subscribe from the `have`
or the `after` that the client sent, so it sends each change after that point again. A log that
waits for a reset (no cursor) drops chunks that are not a reset. `pause()` clears the partial batch,
and a `stale` handle ignores messages. The client opens a new log window only after a batch
commits. One case can stay wrong until the next change of the key: a collection key that an old
chunk adds, and that the host deletes before it reads the subscribe with no flush between. The new
diff does not send the delete, because the key was not in `have`.

## Collections and logs

| Name | Kind | Key | Row | Capability | Host reload event |
| --- | --- | --- | --- | --- | --- |
| `channels.v1` | collection | channel ID | `ChannelSummary`, an item of `GET /v1/channels` | `channel-chats-v1` | `channels-changed` |
| `agents.v1` | collection | agent ID | `ClientAgentSummary`, an item of `GET /v1/agents` | none | `agents-changed` |
| `hidden-agents.v1` | collection | `snapshot` | `HiddenAgentsSnapshot`, the body of `POST /v1/hidden-agents` | `agent-hidden-v1` | `hidden-agents-changed` |
| `sidebar-pins.v1` | collection | `snapshot` | `SidebarPinsSnapshot`, the body of `POST /v1/sidebar-pins` | `sidebar-pins-v1` | `sidebar-pins-changed` |
| `sidebar-layout.v1` | collection | `snapshot` | `SidebarLayoutSnapshot`: the body of `POST /v1/sidebar-folders` with `sidebar-folders-v1`, else of `GET /v1/sidebar-layout` | none | `sidebar-folders-changed` or `sidebar-layout-changed` |
| `notification-levels.v1` | collection | `snapshot` | `AgentNotificationLevelsSnapshot`, the body of `POST /v1/agent-notification-levels` | `agent-notification-levels-v1` | `agent-notification-levels-changed` |
| `conversation-reads.v1` | collection | agent ID | `ConversationReadEntry`: a value of `GET /v1/agents/conversation-reads` with its key as `agentId` | none | `conversation-invalidated`, `conversation` |
| `routines.v1:<agentId>` | collection | routine ID | `Routine`, an item of `GET /v1/agents/<id>/routines` | none | `routines-changed` |
| `workflows.v1` | collection | workflow ID | `WorkflowSummary`, an item of `workflows` in `POST /v1/workflows/list` | `workflows-v1` | `workflows-changed` |
| `crm-customers.v1` | collection | customer ID | `CrmCustomer`, an item of `customers` in `POST /v1/crm/customers` (all pages) | `crm-v1` and an owner or admin | `crm-changed` |
| `queue.v1:<agentId>` | collection | `snapshot` | `QueueSnapshot`, the body of `GET /v1/agents/<id>/queue` | none | `queue-changed` |
| `agent-messages.v1:<agentId>` | log | message ID | `ConversationMessage`, an item of `messages` in `GET /v1/agents/<id>/conversation-page` | none | `conversation`, `conversation-invalidated`, `turn-completed` |
| `channel-messages.v1:<channelId>` | log | message ID | `ChannelMessage`, an item of `messages` in `POST /v1/channels/read` | `channel-chats-v1` | `channels-changed` |
| `conversation-meta.v1:<agentId>` | collection | `snapshot` | `ConversationPageMeta`: the fields of the latest `GET /v1/agents/<id>/conversation-page` that are not messages | none | `conversation`, `conversation-invalidated`, `turn-started`, `turn-completed`, `queue-changed` |
| `channel-meta.v1:<channelId>` | collection | `snapshot` | `ChannelPageMeta`: the body of `POST /v1/channels/read` without `messages` | `channel-chats-v1` | `channels-changed` (marks all channel metas) |

The specs, with the released row decoders, are in
`packages/contracts/src/team-protocol/sync-collections.ts` and, for the logs,
`packages/contracts/src/team-protocol/sync-logs.ts`. The host readers are in
`src/main/team-api/sync-collections.ts` and `src/main/team-api/sync-logs.ts`. Each reader applies
the same visibility as its HTTP route and shares the function with it:

- `visibleConversationReads` (`route-agents.ts`) removes each agent that the viewer cannot see,
  for `GET /v1/agents/conversation-reads` and for `conversation-reads.v1`.
- `isReleasedRoutine` (`route-agent-routines.ts`), `queueResponse` (`route-agent-queue.ts`),
  `visibleWorkflowSummaries` (`workflow-visibility.ts`), `crmCustomerPage` (`route-crm.ts`),
  `visibleSnapshot` (`route-agent-hidden.ts`) and `visiblePeerChannels` (`route-channels.ts`).
- A scoped reader (`routines.v1`, `queue.v1`) returns `null` for an agent that the viewer cannot
  see or that does not exist. Thus an access change ends the subscription with `sync-unavailable`.

A row is the exact per-item JSON of the HTTP route. The reader encodes the value with
`#encodeBody`, the encoder of the HTTP responses, with the viewer's protocol, capabilities and
hidden agents. The viewer protocol comes from the event capabilities (`eventProtocol`). Thus a
client must declare on the event socket (`agent-event-scope`) the same capabilities as on its
HTTP calls. With protocol 10 that is the expanded list (`expandTeamCapabilitiesV10`), not the
short header list. When the lists differ, a row can differ from the HTTP body.

A row keeps the wire key names of the HTTP body, for example `botId` in a routine. The client
HTTP adapter changes them to the current names (`toCurrentAgentKeys`) before it decodes. The sync
client decodes the row without the adapter, so each spec decoder does the same change first
(`wireDecoder`). `sidebar-layout.v1` and `conversation-reads.v1` do not change keys, because their
HTTP paths are not changed (`isUntranslatedPath`). `channels.v1` keeps its released decoder.
The log specs (`agent-messages.v1`, `channel-messages.v1`) also use `wireDecoder`, because a
message row can have `senderBotId` or a reaction actor `{kind: "bot", botId}`. The desktop
rebuilds a conversation page from the log and the meta row with current names. It changes them back
to the wire names (`wireSyncBody`) before it sends the page through the HTTP decoder.

A `snapshot` row holds the full HTTP body. The client rebuilds the response from the one row.
For `queue.v1` this keeps `QueueSnapshot` as it is, with its delivery order and the window that
`queueResponse` makes.

The order of `agents.v1` and `conversation-reads.v1` is not in the row, so these specs have no
`compare`. Read them by key. The other list specs sort as the HTTP route: channels by `createdAt`,
routines and workflows newest `updatedAt` first, CRM customers by `number`.

The workflow and CRM readers are asynchronous (Effect services). Their push can arrive after the
reload event. The other readers are synchronous, so their push arrives first.

### Message logs

The message logs use the change sequence of the host database (migration
`0071-sync-change-sequence`). The table `sync_message_changes` has one row for each message that
changed: `scope` (`thread` or `channel`), `owner_id` (the thread or channel ID), `message_id`,
`deleted`, and an `AUTOINCREMENT` `sequence`. Triggers on `projection_thread_messages` and
`projection_channel_messages` replace that row on each insert, update and delete. An update that
does not change a shown column (for example only `last_event_sequence`) records nothing. A
delete of a thread or a channel deletes its change rows. The migration does not fill the table:
the first window of each client is a `latest` read.

The cursor is `<sequence>.<tag>`. The tag is 12 hex characters of the SHA-256 of the shared
visibility key (`teamSyncSharedKey`), the scope and the owner. Thus a cursor of another viewer, another thread or
another channel gets `reset`. `since` also answers `reset` for a cursor that does not parse, a
sequence after the last change, or more than 1,000 changes after the cursor.

- `latest` reads the last change, then the HTTP page (the same function as the route), so a write
  during the read comes again through `since`. The agent window is at most 100 messages (the HTTP
  page limit); the channel window is the channel page (100).
- `older` takes the HTTP older cursor: the conversation page cursor for an agent, the
  `beforeSequence` for a channel. The last page has `olderCursor: null`.
- `since` reads the changed rows after the cursor with the same marker filter as the HTTP page.
  A changed row that the viewer cannot see is a delete.
- A thread row `order` is the shown order of the HTTP page: `group_start`, `group_first`,
  `group_id`, `turn_rank`, `created_at` and `ordinal`, each padded to a fixed width. A message
  that comes in the middle of a turn sorts inside the turn. A write can change the group columns
  of other messages of the same turn; these rows also come through `since`. A channel row `order`
  is its `sequence`.
- The readers apply the same visibility as HTTP. An agent log is `null` for a hidden or unknown
  agent. A channel log is `null` without `channel-chats-v1`, for an unknown channel, or for a
  channel that the viewer cannot see (`channelVisible`).

`TeamApiServer` calls `changedLog` (`#signalSyncLog`) for a message write, an edit, a reaction, a
delete and the end of a stream, not for each streaming delta.

### Page meta and references

A client rebuilds the HTTP page from a log, its meta collection and the log references, with the
pure helpers in `packages/team-client/src/sync-pages.ts`:

- `conversationPageFromSync(rows, meta, references, {olderCursor, newerCount})` gives the
  `ConversationPage` of `GET /v1/agents/<id>/conversation-page` after the client HTTP adapter
  (`botId` becomes `agentId`). For the latest page, pass all rows of the handle and the handle
  `olderCursor()`. The page equals the HTTP page with `limit` equal to the number of rows, because
  the window starts at a turn boundary. For an older page, pass the rows of that page and
  `newerCount`, the number of rows after it.
- `channelPageFromSync(rows, meta, {olderCursor})` gives the latest `ChannelPage` of
  `POST /v1/channels/read`. It keeps the rows from `meta.olderCursor`.
- Each helper returns `null` while the meta and the log do not agree (the two arrive in separate
  messages). Show the last page and wait for the next change.

`ConversationPageMeta` has `agentId`, `threadId`, `activeTurnId`, `revision`, `readState` (for the
viewer), `messageCount`, `oldestAt` and `historyExtent`. The helper makes `pageInfo` from them:
`olderCount` is `messageCount` minus the rows of the page and the newer rows, and `olderCount`
and `oldestAt` are in `pageInfo` only with `history-extent-v1`, as in HTTP. `olderCursor` comes
from the log. The meta does not hold `references` or `olderCursor`, so a new message does not
change it. `ChannelPageMeta` is the channel page without messages: `channel`, `tasks`,
`olderCursor`, `throughSequence`, `olderCount`, `oldestAt` and `waits`.

References go through the log, not through the meta. The `latest` and `older` reads send the
`references` of the HTTP page. `since` sends the targets of `replyToMessageId` that are not in
the same batch, read with the same marker filter. The helper takes from the side map each target
that is not in the page rows. Thus the client shows each quoted message, also for older pages.

Limits:

- The host saves pending text and reconciles the mailbox before it reads the agent log or its
  metadata. Reconciliation can load recent messages when the thread or mailbox changes.
  `readConversationMetadataFor` then reads the thread header, the visible message count,
  the oldest visible date and the member's read state without loading another message page.
  `ConversationQueries` caches the count and date for each marker filter until the thread's
  message change sequence changes. The log checks for one older visible message to set its
  cursor. The HTTP page still includes the exact count for clients with `history-extent-v1`.
- `channels-changed` marks the meta of its channel only. It marks all channel metas when the tasks
  or the assignments of that channel change (`channelWaitsMark`), because `waits` depends on the
  tasks of other channels. It also marks them on `usage-limit-reached`, `runtime-snapshot` (a usage
  limit ends) and `host-turn-limits-changed`, because `waits` depends on the usage limit and the
  channel turn limit of each agent. The channel meta encodes the page without its messages.
- HTTP halves a page or cuts long text to fit one WebRTC frame. Sync does not. The rebuilt page
  equals the HTTP page only when the HTTP page fits.
- `since` does not refresh the queue positions of queued messages (`refreshQueuePositions`).
- When the HTTP cursor is longer than 1,024 characters, the log uses its own older cursor.
- Older channel pages are not rebuilt: use the log rows.

### Inline page meta (`sync-log-meta-v1`)

`sync-log-meta-v1` is an optional protocol 10 capability. With it, the host sends the page meta in
the message log, so the rows and the meta of one page arrive in the same message. The client then
does not subscribe to `conversation-meta.v1` or `channel-meta.v1`.

- The host adds `meta` only for a viewer that sends `sync-log-meta-v1`. The value is the same row
  as the meta collection of that viewer (`readState` is for the viewer).
- The log gives the meta with its own `meta(viewer, param)` method, not in `latest` or `since`. The
  rows of a `shared: true` log stay shared by `teamSyncSharedKey`. The hub reads the meta for each
  viewer after the rows and keys its per-flush cache by `teamSyncViewerKey`, so two members with
  the same role, capabilities and hidden agents never get the `readState` of the other member. A log
  with `sharedMeta: true` (`channel-messages.v1`) shares the meta by `teamSyncSharedKey`, as
  `channel-meta.v1` does.
- `SyncHub` keeps the version of the last meta that it sent for each log subscription. It puts the
  meta on the last chunk of a window and sends it only when it changed. A change of the meta only
  sends `sync-log-changes` with `rows: []`, `deletes: []` and the new meta.
- The host marks the log on each meta event: a turn start and end, a read mark of the agent, and
  `usage-limit-reached`, `runtime-snapshot` and `host-turn-limits-changed` for all channel logs.
- `SyncLog.meta()` gives the last meta. The `decodeMeta` option of `log()` decodes it. A reset,
  `sync-unavailable` or a failure clears it.
- The decoder refuses a `meta` that is not an object or that is larger than 1 MiB.

## Clients

| Client | Owner of the sync client | Exposure |
| --- | --- | --- |
| Web client | `src/renderer/src/features/web-client/web-runtime.ts` | The runtime reads a handle when it is `synced`, and uses HTTP for each other status. |
| Desktop with a joined server | `src/main/remote-server-sync.ts`, one per server, next to `RemoteServerManager` | The `remote` branch of each IPC read returns the synced copy. The event `agent:sync-changed {serverId, name}` tells the renderer to read again. |
| Mobile | `apps/mobile/src/features/workspace/sync/`, one per server in `MobileWorkspaceProvider` | The stores read a handle when it is `synced`. The encrypted workspace cache shows the old copy until the handle is `synced`. |
| Browser extension | `apps/browser-extension/src/workspace.ts`, one per open server | The side panel reads a handle when it is `synced`, and uses HTTP for each other status. The X agent lookup uses the synced agents. |

The web client and the browser extension share `createClientSync`
(`packages/team-client/src/client-sync.ts`). It opens the collections and logs, turns each change
into the released agent event, and counts the writes that the next read must wait for. It keeps one
agent scope and one channel scope. The web client moves the channel scope only when the user
selects a channel. A prefetch of another channel page does not move it. The conversation log has `maxRows` 100 and
the channel log has `maxRows` 200, so a log that stays open does not grow without a limit.

The web client and the browser extension always deliver a reload signal that a synced handle
makes. They drop a released host reload event only when the same signal came from sync in the last
2 seconds. A host event can come before the sync change, and then the read returns the old copy, so
the later sync signal must not be dropped.

### Web client host pool

The web client keeps one background peer for each other shown server
(`src/renderer/src/features/web-client/web-host-connections.ts`). A background peer with `sync-v1`
subscribes only to `agents.v1` through `createAgentsSync`. A resync sends `have` and gets only the
changed rows. A host without `sync-v1` keeps `GET /v1/agents`. A settings read waits for an agents
sync that is in progress, and reads HTTP only when the sync is not synced.

When the user opens a server that has an online background peer, `handOver` gives the peer, its
host lock, its compatibility and its agents sync to the runtime. The peer answers `connect` with
`kept: true`, so the runtime does not dial again and does not read `GET /v1/compatibility` again.
`createClientSync` keeps the synced agents handle (`inherited`) and opens the other collections.
The runtime gives the previous server to `demote` with its peer, lock, compatibility and agents
handle (`keepAgents`), so a switch back is also instant. When the pool refuses the peer (the server
is hidden, removed, resting or has a new key), the runtime closes it. When a kept peer is stale,
`connect` dials again and the runtime reads the compatibility again. Sign-out closes the runtime and
the pool, which close every peer and release every lock.

The browser extension waits up to 2 seconds for the first sync (`ClientSync.ready`) before its first
load, so the first load reads the synced handles and does not send the same HTTP reads.

### Desktop with a joined server

- Each desktop spec has the same `name` as the shared spec. Its decoder sends the row through the
  desktop HTTP pipeline: `decodeRemoteResponseBody` with the HTTP method and path, then
  `addRemoteWireExtensions`, then the decoder of the IPC read. Thus the synced value is the same as
  the HTTP value.
- A global collection opens when the server is online and the host has the capability that its
  route needs. A change of these capabilities opens the collections again.
- `agents.v1`, `channels.v1`, `hidden-agents.v1`, `notification-levels.v1` and
  `conversation-reads.v1` open on all servers. `sidebar-pins.v1`, `sidebar-layout.v1`,
  `workflows.v1` and `crm-customers.v1` open only for a server that a window shows (the selected
  server or the server of a chat window), or at the first IPC read of the collection. Thus a
  desktop with many joined servers does not sync the large collections of servers that no window
  shows. The synced copy stays in memory only.
- The main process sorts a list once for each new synced copy and keeps the result until the next
  change. The shared client also keeps its sorted copy until the next change.
- A scoped collection (`routines.v1`, `queue.v1`) opens on the first IPC read for the agent. That
  read uses HTTP. Each server keeps at most `REMOTE_SYNC_SCOPES_PER_SERVER` (8) scopes per
  collection open, and releases the scope that was read least recently. A scope is also released
  when its agent leaves the synced `agents.v1` list.
- The desktop keeps the order of the HTTP route. `agents.v1` keeps the host order of the first
  copy and puts new agents in front. `channels.v1` keeps the host order. Routines, workflows and
  CRM customers use the sort order of the spec. CRM pages use the same page size and `next` as the
  host store.
- For `queue.v1`, the main process also sends the released `queue-changed` agent event, and the
  event refresh does not read the queue over HTTP while the scope is synced.
- The released reload events stay. Thus the renderer can read twice for one change.
- The workflow controller does not read a workflow again for the event of its own save. It puts the
  saved revision, graph and summary into the open workflow in one write. The canvas then uses the
  saved graph as its merge base. In Solid 2, a second write in the same batch reads the old value,
  so two writes put the old graph back, and two people who edit the same note do not agree.
- An IPC read of the latest conversation page opens `agent-messages.v1` (limit 50) and
  `conversation-meta.v1` of the agent. An IPC read of the latest channel page opens
  `channel-messages.v1` (limit 100) and `channel-meta.v1` of the channel. The two handles are one
  scope, with the same limit and release rules as a scoped collection. A channel scope is released
  when its channel leaves `channels.v1`.
- When both handles are `synced`, the read returns the page that `conversationPageFromSync` or
  `channelPageFromSync` rebuilt, sent through the desktop HTTP pipeline. When the helper returns
  `null`, the read returns the last rebuilt page. Without a rebuilt page, the read uses HTTP. A
  conversation read with a limit less than 50 (the read state check) and all older pages use HTTP.
- The log has `maxRows` 100 for an agent and 200 for a channel. When it holds more rows, the sync
  client opens a new window in the background (see [Client](#client)). The log stays `synced`, so
  the read returns a page rebuilt from the current rows. The conversation page is cut to the 100
  newest rows (`limit` of `conversationPageFromSync`). `sync-unavailable` on the log or the meta
  clears the page.
- A local write (a request that is not `GET` and not a read `POST`) adds one to the write count of
  its scope: `workflows`, `crm`, `channels`, `messages` or `workspace`
  (`packages/team-client/src/sync-write-scope.ts`). The classifier lists each write route of the
  synced data. A `POST` that it does not know gets no scope. The next synced read of that scope
  sends one `sync-barrier` and waits for the answer, so the read includes the change of the write.
  `barrier()` gives `false` when no answer comes in time, when the send fails, or when the client
  stops. On desktop, web and mobile, the read then uses HTTP, and the write stays pending, so the
  next read sends a new barrier. The web client uses the same classifier and `WriteBarrierTracker`.
- The rebuilt conversation page holds all rows of the log, up to 100. When new messages arrive, it
  can hold more rows than the limit of the read. It is the same as the HTTP page with a limit of
  that number of rows.
- A new rebuilt conversation page goes to the renderer as the released `conversation-page` agent
  event, and the event refresh does not read the conversation over HTTP while the scope has a
  rebuilt page. A rebuilt channel page sends `agent:sync-changed` with the log or meta name; the
  renderer then reads the channel again, as on `channels-changed`.
- When the host advertises `sync-log-meta-v1`, the scope opens only the log and rebuilds the page
  from `log.meta()`. Without it, the scope opens the log and the meta collection.
- The log and meta changes of one page in the same task make one rebuild and one
  `agent:sync-changed`. For a page change, the renderer reads only the channel page, not the channel
  list.
- The renderer reads a collection again once for each `agent:sync-changed`. When changes come while
  a read runs, it reads one more time after that read.
- After a reconnect to the same server, a host with `sync-v1` sends the synced collections again,
  and the renderer reads them on `agent:sync-changed`. Thus the workspace load reads only the status,
  the models and the browser state, not the agents, the read states, the sidebar, the hidden agents
  or the notification levels. A host without `sync-v1` gets the full read.
- The main process sends the agent events that only the selected server uses
  (`conversation-page`, `conversation-invalidated`, `channels-changed`, `waits-changed`,
  `usage-changed`, `thread-turn-completed`, `sidebar-pins-changed`, `sidebar-layout-changed` and
  `hidden-agents-changed`) only to the windows that show that server. The preload still checks each
  event.
- A runtime snapshot request for a server waits for the answer. A second request for the same server
  before the answer does nothing, for at most 10 seconds (`SNAPSHOT_REQUEST_WINDOW_MS`) and until
  the connection closes. `getRuntimeSnapshot` asks only the server that the window names.

### Mobile

- `MobileServerSync` (`server-sync.ts`) keeps one sync client per server.
- After a short drop (offline, then online without `resync`), the client resubscribes at once with
  `have` and `after`. It reads `GET /v1/compatibility` again in the background. When the
  capabilities are the same, nothing more occurs. When they changed, the client is configured
  again. An update-required answer or safe mode closes the client and keeps its log checkpoints.
  Each next reconnect reads `GET /v1/compatibility` again, and an answer that permits sync starts
  a new client from the saved checkpoints. An error keeps the client as it is.
- After a transport reset (a new peer connection), the client reads `GET /v1/compatibility` before
  it sends a sync message. An error keeps sync paused.
- A host message that does not decode pauses the client and resubscribes. After 3 such messages
  the client stays paused until the next reconnect, so a bad host cannot cause a tight loop.
- Each local write (a request that is not `GET` and not a read-only `POST` route) counts in its
  scopes (`write-scopes.ts`): `workflows`, `messages`, `channels` or `workspace`. A write to
  another route counts in all scopes. A read waits for one barrier only when its scope has a write
  that a barrier did not cover yet. Another read uses the synced copy at once. One barrier covers
  all scopes up to the counts from before it. When `settle` gives `false` (no barrier answer), the
  read uses HTTP and the write stays pending, as on desktop and web.
- A chat screen holds `agent-messages.v1` (limit 50) and `conversation-meta.v1` of its agent. A
  channel screen holds `channel-messages.v1` (limit 100) and `channel-meta.v1`. The latest-page
  read uses the rebuilt page, cut to the mobile HTTP page shape. When the helper returns `null`,
  there is no page and the read uses HTTP. While the log or the meta is not `synced`, there is no page
  and the read uses HTTP. Older pages and streaming deltas stay on HTTP and events.
- When the host advertises `sync-log-meta-v1`, the screen does not hold the meta collection and
  uses `log.meta()`. When the host gets the capability after an update, the meta collection
  binding closes.
- The web client and the extension (`createClientSync`) do the same.
- The conversation log has `maxRows` 100 and the channel log has `maxRows` 200. The sync client
  opens a new window in the background, and the read uses the page rebuilt from the current rows
  until the reset arrives.
- The encrypted workspace cache saves the collection versions (`syncVersions` in
  `~workspace.bin`) and the log checkpoints (`syncLogs` in `~pages.bin`). It saves only the
  versions of `agents.v1` and `channels.v1` (`WORKSPACE_CACHE_SYNC_COLLECTIONS`), so a change in
  another collection does not write the cache again. Each one is saved only
  with the cached data that it agrees with, and counts in the 6 MB limit. A cold start seeds the
  sync client with them (`seedCollection`, `seedLog`). A log checkpoint does not save `meta`; on a
  host with `sync-log-meta-v1`, the first diff after a seeded subscribe sends the current `meta`.
- `agents.v1` sorts by the `agentOrder` of the sidebar layout first. Then it keeps the previous
  order and puts new agents in front.

## Add a collection or a log

1. Add a spec to `packages/contracts/src/team-protocol/sync-collections.ts`: the base name with a
   version suffix, the key, the decoder of the released row type, and a sort order when the host
   order is not in the row.
2. Add the host reader. `read(viewer)` must apply the same visibility as the HTTP route; share the
   function. Return `null` when the viewer does not have the capability that the route needs.
   Encode the value with `sources.response(...)` and the HTTP method and path, so that the row is
   the HTTP JSON. The per-flush cache key (`teamSyncViewerKey`) has the member, the role, the
   protocol, all capabilities and the hidden agents, so viewers do not mix. Set `shared: true` only
   when the rows do not depend on the member: the hub then uses `teamSyncSharedKey` (the role, the
   protocol, the capabilities and the hidden agents), and members with the same view share one
   read and one encode.
3. Call `changed(name)` or `changedLog(name)` where the data changes. When a broadcast event tells
   clients to reload, call `flush()` before the broadcast.
4. In each client, read the handle when its status is `synced` and use HTTP for each other status.
   Keep the HTTP path while a host in the support window does not serve the name.
5. Add the steps to `scripts/sync-e2e.ts`, or to `scripts/sync-log-e2e.ts` for a log.

## Sync in the sign-in step

On a WebRTC connection, a desktop client sends its first sync messages in the `auth-complete` frame
(`sync`, at most `TEAM_PROTOCOL_V2_INITIAL_SYNC_LIMIT` (256) messages). The frame then also has a
`compatibilityRequest` with the capability lists and the client kind. The host reads these fields
only after it verified the client Ed25519 proof and the two nonces, and after it opened the session.
It then makes the `GET /v1/compatibility` read itself and returns the result as `compatibility` in
`auth-confirmed`. When the result has status 200, the host sends the sync messages to its event
socket and sets `initialSyncAccepted: true`. The client then does not send the same subscribe
messages again on the `events` channel.

- A host that does not know the fields drops them, and its `auth-confirmed` has no `compatibility`.
  The client then reads `GET /v1/compatibility` and sends the subscribe messages on the `events`
  channel, as before. An older client does not send the fields, and the host answers as before.
- A malformed field closes the connection, as a malformed sign-in frame does.
- WebRTC channels do not keep an order between them. Thus the client keeps the `events` frames that
  arrive before `auth-confirmed` (at most 1,024 frames or 8 MiB) and reads them after it.
- The shared peer (`packages/team-client/src/remote-peer.ts`) of the web client, the extension and
  the phone app makes a new sync client after each compatibility read. It sends only
  `compatibilityRequest`, and uses the returned `compatibility` instead of the read.
- After a live connection drops, the first new connection starts after 50–150 ms. Later attempts
  wait 500 ms, then 1 s, 2 s and more, up to the same limits as before. A connection that drops
  again in less than 30 s does not get the short first wait.

## Compatibility

`sync-v1` is an optional protocol 10 capability. A client sends sync messages only when the host
advertises `sync-v1`. Hosts and clients without it keep the HTTP reads and the reload events.
Removing those paths needs the 60-day support window.

A client uses the inline meta only when the host advertises `sync-log-meta-v1`. With an older
host, it keeps the meta collections. An older client does not send the capability, so the host
does not add `meta` to its log messages.

## Check

CI runs `test:remote-sync` (the desktop with a joined server) and `test:remote-sync-webrtc` (the
same over the WebRTC transport) in the Team API routes E2E job when desktop code changes.
`test:sync`, `test:sync-log` and `test:mobile-server-sync` (the mobile sync client against a host)
are manual checks. The
job also runs when `apps/mobile/src/features/workspace/sync/` changes (the `mobile_sync` lane).
`test:web-sync` and `test:extension-sync` need a dev stack and run only by hand. `test:team-webrtc-wire-parity` decodes valid and invalid sync messages as WebRTC frames
(client messages in `event-control` frames, host messages in `event` frames) and with the
`sync-v1.ts` decoders, and fails when one is accepted or refused incorrectly. It also decodes valid and
invalid `auth-complete` and `auth-confirmed` frames with the sign-in fields, and with `--before` it
checks that the older decoders accept them. `test:fast-sync-connect` connects a desktop client
through a 60 ms loopback link with and without the sign-in fields. It checks that a reconnect is at
least 50% faster from the open channel to the synced agents, that the first retry is fast, that a
down host gets no tight retry loop, and that the host refuses the fields without a valid sign-in.
The report is `.openbot-build/fast-sync-connect-e2e/report.json`.
The `event` frame decoder accepts any JSON payload: only `decodeSyncServerMessage` refuses an
invalid host message.

`scripts/sync-hub-cases.ts` (run by `bun run test:sync`) drives `SyncHub` with test collections and logs. It checks
the `limit` of a live reset, the shared `latest` read, the shared subscribe read and its end after a
change, the upserts and deletes of `readKeys`, a large response above the hard mark, the close of a
stalled client, a drain check after a subscribe adds data to the buffer, and the held live pushes of a slow
client.

`bun run test:sync` (`scripts/sync-e2e.ts`) starts a host and checks the subscribe diff, the push
before each reload event, an update, a visibility change, the barrier, a reconnect with `have` and
with a log cursor, older log pages, the team-client store with `mutate`, `sync-unavailable`, and
the refusals. The report is `.openbot-build/sync/report.json`.

For each collection, the check also compares the subscribe rows with the HTTP route, pushes a
change through a Team API route, and sends a change that must reach only the right viewer or scope.
It checks that a channel rename reads only that channel, that a new or deleted workflow and a new
or deleted customer do not read the full list, that an agent proposal reads no customer, and that
its approval sends only that customer.
It checks that `GET /v1/agents/conversation-reads` and `conversation-reads.v1` do not show an agent
that the member cannot see, that an access change deletes the agent and read rows and ends the
scoped subscriptions, and that a client without `sync-v1` keeps each reload event and HTTP read.
The HTTP calls send protocol 10 capability lists with the absent list, so that the host uses the
same capabilities as the event socket.

`bun run test:sync-log` (`scripts/sync-log-e2e.ts`) starts a host and checks the message logs
against the HTTP routes: the latest window and each older page (the last page has
`olderCursor: null`), a new message, an edit, a reaction and a delete through `since`, a message
inserted in the middle of a turn, a reconnect with `after` that gets only the diff, a reset for an
unknown cursor, a cursor of another viewer and more than 1,000 changes, a live reset after more
than 1,000 changes that sends no more rows than the `limit` of the subscribe, `sync-unavailable` for a
hidden or unknown agent and a channel that the member cannot see, and `createSyncClient().log`
with `loadOlder` and a change to a loaded older row. It also rebuilds the latest agent and channel
pages from the logs, the meta collections and the references, and compares them with the HTTP
pages: at first, after a new message, a reaction, a turn start and end, a read mark and a quoted
reply to a message outside the window, and for an older agent page with its references. A second
page client uses `sync-log-meta-v1` and makes the same pages from the logs only. The check also
sends the meta once in the first window, sends only the new meta for a turn start and end and for a
channel wait refresh, and sends a read mark only to the reader. A second member with the same role,
capabilities and hidden agents (the same `teamSyncSharedKey`) keeps its own `readState` after a read
mark and after a shared row change. A client without the capability gets no meta. The report is `.openbot-build/sync/log-report.json`.

`bun run test:remote-sync` also checks that the desktop with a `sync-log-meta-v1` host gets no
meta collection messages, and that with a host that does not advertise it, the desktop subscribes
to the meta collections.

`bun run test:remote-sync-webrtc` (`scripts/remote-server-sync-webrtc-e2e.ts`) joins a host with
`RemoteServerManager` over the `webrtc-v2` transport. Two loopback bridges carry the data channel
frames in memory to a real `TeamWebRtcHostPeer`, with the end-to-end authentication. The check
counts the sync `event-control` and `event` frames and the host HTTP calls. It checks the first
channel sync, a live change, a drop and a reconnect that gets only the diff, a lost sync event frame
that causes `event-reset` and a resubscribe, and the `agent-messages.v1` log before and after a
reconnect. It does not run ICE, DTLS or Signal. The report is
`.openbot-build/remote-server-sync-webrtc-e2e/report.json`.

`bun scripts/web-multi-host-sync-e2e.ts` runs the real web runtime and host pool against scripted
host peers. Each host serves `agents.v1` from a real `SyncHub`. It checks that a switch to a
background server and back makes no dial and no compatibility read, that a background resync gets
a `sync-v1` diff and not `GET /v1/agents`, that a host without `sync-v1` keeps HTTP, that a stale peer
dials again, and that sign-out closes all peers. With `--baseline=<git ref>` it also runs the web
client files of that ref and compares the switch time, HTTP calls and bytes. It does not run
WebRTC, Signal or a real host. The report is `.openbot-build/web-multi-host-sync-e2e/report.json`.
