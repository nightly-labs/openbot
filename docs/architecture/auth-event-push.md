# Auth event push

Status: `AUTH_EVENT_PUSH` is `on` in production from 2026-12-06 and in `env.test`, and `off` in `env.preview`.
Step B3 of the 100x plan.

With the mode `off`, each session end and each sign-in revoke writes one `remote_auth_events` row,
and the outbox sends it to each Signal home (see
[Auth event catch-up](signal-restart.md#auth-event-catch-up)). These rows are about 574 D1 primary
writes each minute.

With the mode `on`, the Worker sends these events to each Signal home directly, before the D1
commit. It writes a `remote_auth_events` row only when a Signal home did not store the event, in the
same batch as the commit. For the HostState source, the HostState object sends the event.

## Events that the push sends

| Writer | Event | Mode `on` |
| --- | --- | --- |
| `RemoteControlPlane.endSession` (D1 source) | `remote-session-ended` | The push, then one batch: the fallback rows and the `UPDATE`. |
| `#endObjectSession` (HostState source) | `remote-session-ended` | The object queues the event in the end commit and sends it from its alarm. |
| `endUserSessions` | `remote-session-ended` for each open session | A replica read of the open sessions, the push, then one batch. |
| `endAccountSession` | `remote-session-ended` for each bound session | as above; the sessions end before the revoke, so the trigger finds none. |
| `D1AuthRepository.revokeSession` (sign-out) | as above | as above |
| `revokeMobileSession`, `revokeAccountSession`, `revokeMobileAuthDevice` | as above | as above |

### Push before the commit

The D1 writers (`#endPushedSessions` in `remote-control-plane.ts`, `#revokeEndingRemoteSessions` in
`d1-auth-repository.ts`) do these steps:

1. Read the open sessions in scope from a replica (`openRemoteSessionsStatement`).
2. Send each event to each Signal home and wait for the answers (`pushAuthEventPayloads`). This
   step writes nothing.
3. Run one atomic batch: the fallback rows for the homes that did not store the event, a guard
   `INSERT ... SELECT` (`missedRemoteSessionEndsStatement`), the `UPDATE` that ends the sessions
   (`endRemoteSessionsStatement`), and the revoke, if there is one.
4. After the commit: note the retry time. When the guard inserted rows, deliver them at once. Then
   sync the host truth.

The guard inserts a row for each open session in scope that the replica read did not see (a replica
that is behind). The `UPDATE` then ends that session too, so the 0018 trigger finds no open session.
On the normal path the guard inserts no row.

A request that stops after step 2 and before the commit leaves Signal with the end, and D1 with a
valid session. This is fail closed: Signal refuses the session, the request fails, and the client
retries. The retry sends the event again (no effect) and commits. An end that D1 has and Signal does
not have cannot occur.

### HostState source

The HostState object checks the actor, so the Worker cannot send the event before the end. With the
mode `on`, `endTruthSession` writes the end and a row in its `host_auth_push` table in the same
commit, sets the alarm and answers `pushed: true`. The Worker then sends nothing. The alarm sends
the queued events with the same rules as the Worker, writes the fallback rows to D1 and deletes the
queued rows. When the D1 write fails, the rows stay and the alarm tries again with the outbox
backoff. A queued row older than 24 hours is deleted and logged ("Host auth events were dropped
after one day."); the catch-up keeps rows for 24 hours too.

An object of an older release answers with no `pushed` flag, so the Worker sends the event as before.

These writers stay on the D1 outbox in both modes. They are rare:

- Other sign-in revokes through the trigger: `scimSetActive`, `revokeMobileConnectLink`,
  `mobileSessionStatements`, `redeemClaim`, `#finishDelete` and `issueTransferredOwnerSession`.
- Membership, route and server list events: `remote-membership-revoked`, the `*-route-revoked`
  events, `account-servers-changed` and `account-profile-changed`.

## Signal capability

The Worker adds `OpenBot-Auth-Event-Store: 1` to each push. The route, the body and the HMAC
signature do not change.

A Signal of this release with a state directory (`REMOTE_STATE_DIR`) appends the event to its auth
event journal before it applies it. When the append is on disk (`datasync`), it answers 204 with
`OpenBot-Auth-Event-Stored: 1`. A Signal of an older release ignores the request header and
answers 204 with no answer header. A Signal with no state directory also answers with no header.

The Worker decides for each event and each Signal home, from that answer:

| Result of the push | D1 row |
| --- | --- |
| Each home answered with `Stored: 1` | none |
| Each home answered 2xx, and one or more had no `Stored` header | one row, marked delivered (`attempts 0`, `attempted_at` now), so that the catch-up returns it |
| One or more homes failed | one row with `attempts 1`, `pending_targets` set to the failed URLs, and the next try in 60 s |
| No Signal home is set | one delivered row, as with the mode `off` |

The existing outbox delivers a pending row as before. The retry does not ask to store, because the
row stays for the catch-up.

The host truth sync of the ended hosts runs after the commit. The Worker writes the fallback rows
in the commit batch. A retry from the outbox (`pushRemoteAuthEvents`) writes them in its own batch,
and the host truth sync runs also when that write fails.

## Signal journal

`remote/api/src/auth-event-journal.ts` keeps the stored events in
`<REMOTE_STATE_DIR>/auth-events/`:

- One file for each 5-minute period and each process (`auth-events-<period>-<pid>-<start>.journal`,
  mode 600). Two processes of a handoff never write the same file.
- Each line is `{at, body, mac}`. The MAC is HMAC-SHA256 with `REMOTE_SESSION_SECRET` over
  `openbot-signal-auth-event-v1.`, the time and the body.
- The appends that arrive during a write go in the next write (group commit). Each write ends with
  `datasync`.
- A file is deleted 15 minutes after the end of its period. A snapshot older than 10 minutes is
  refused, so the journal covers each snapshot that a restart can use.

At a restore, Signal reads the journal from the snapshot time minus 120 s and applies each event,
then runs the catch-up. A line with a bad MAC, a torn line or a line that is not JSON is skipped.
When the journal cannot be read (an I/O error, or a file larger than 32 MB), a crash restart takes
the safe path: it keeps only the refusals and checks each session with the account service.

## No lost revoke

- A home that stored the event has it on disk before the Worker counts it as stored. A crash
  restart reads it from the journal; a handoff sends it to the other process as before.
- A home that did not store the event gets a D1 row. The row is in the catch-up for 24 hours, as
  before.
- A home that failed gets the row by the outbox retry and also by its catch-up.
- A duplicate (a retry, or a journal event that the catch-up also returns) has no effect.

## Rollback

Set `AUTH_EVENT_PUSH` to `off` and deploy the Worker. The Worker then writes each row as before.
Signal needs no change: an event that it journaled stays valid, and the journal files are deleted
after 15 minutes. A rollback of Signal to an older release is safe while the mode is `off`. With
the mode `on`, an older Signal does not answer `Stored`, so the Worker writes the row for it.

## Known gaps

- The push is in the request. All sends of one push share one 5 s deadline, so a Signal home that
  does not answer adds up to 5 s to a session end or a sign-out, also for a user with many sessions.
  A send that the deadline stops gets a D1 row and a retry.
- With the mode `off`, `#endObjectSession` with the HostState source writes the row after the
  object end, as before. An isolate that stops between the two loses the event.
- A row in the `host_auth_push` table of an object is deleted after 24 hours when D1 cannot take its
  fallback rows for that long.
- While a Worker of an older release runs with an object of this release, both send the event. A
  duplicate has no effect.
- A Signal home that a later change adds to `REMOTE_AUTH_WEBHOOK_URLS` does not get the earlier
  pushed events. It has no session from before.

## Test

`bun run test:auth-event-push` (`apps/auth-api/scripts/auth-event-push-e2e.ts`) runs the Worker
code on SQLite and starts real Signal processes. It counts the writes to `remote_auth_events` with
temporary triggers. The report is in `.openbot-build/auth-event-push/report.json`. It checks:

- Mode `on` with a capable Signal: a host session end, an end of all sessions, an account session
  revoke and a sign-out make 0 writes. Each event is in the journal. The running Signal refuses the
  ended session.
- A crash (SIGKILL) and a restart with a snapshot that still trusts the ended session and has no
  refusal for it: the host resumes with no account service check, and the ended session is
  refused. D1 has no row for it, so the journal refused it.
- An older Signal, or a Signal with no state directory, as a second home: one delivered row that the
  catch-up returns.
- A failed home: one pending row for each event with only that home as target. The outbox then
  delivers it.
- A D1 batch that fails after the push: the end and the revoke fail, D1 keeps the sessions valid,
  and Signal already refuses the session. A retry commits with no row.
- A replica that misses the open sessions: the guard writes one row for each, and the delivery
  sends them.
- The HostState source, in workerd (`auth-event-push-object-worker.ts`, started by
  `auth-event-push-object-host.ts` in a Node process): the object sends the end from its alarm and
  the Worker sends nothing; an object that stops (`ctx.abort`) after the end commit still sends it;
  a home that is down gets one pending D1 row, and the delivery sends it later.
- A host register in workerd, with `HOST_LIST_COPY_MODE` `on` and the `notices` cut off: without the
  `claim` cut of `TRUTH_ADD_BACK_CUTS`, it makes 2 claim `UPDATE`s and 1 leased event `SELECT`.
  With the cut, it makes 1 claim `UPDATE` and no leased event `SELECT`. In the two runs, each home
  gets the new `auth_epoch` once, and each D1 row is delivered.
- Mode `off`: the rows are written and delivered as before, and Signal journals nothing.
