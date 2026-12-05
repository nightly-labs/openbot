# Auth event push

Status: `AUTH_EVENT_PUSH` is `off` in production and in `env.preview`, and `on` in `env.test`.
Step B3 of the 100x plan.

With the mode `off`, each session end and each sign-in revoke writes one `remote_auth_events` row,
and the outbox sends it to each Signal home (see
[Auth event catch-up](signal-restart.md#auth-event-catch-up)). These rows are about 574 D1 primary
writes each minute.

With the mode `on`, the Worker sends these events to each Signal home directly, after the D1 commit.
It writes a `remote_auth_events` row only when a Signal home did not store the event.

## Events that the push sends

| Writer | Event | Mode `on` |
| --- | --- | --- |
| `RemoteControlPlane.endSession` (D1 source) | `remote-session-ended` | The `UPDATE` runs alone, then the push. |
| `#endObjectSession` (HostState source) | `remote-session-ended` | The push replaces the row insert. |
| `endUserSessions` | `remote-session-ended` for each open session | `UPDATE ... RETURNING`, then one push. |
| `endAccountSession` | `remote-session-ended` for each bound session | The sessions end before the revoke, so the trigger finds none. |
| `D1AuthRepository.revokeSession` (sign-out) | as above | as above |
| `revokeMobileSession`, `revokeAccountSession`, `revokeMobileAuthDevice` | as above | as above |

A revoke in the repository first ends the open remote sessions of the sign-in
(`endBoundRemoteSessionsStatement`, the same rule as the trigger of migration 0018) in the same
batch as the revoke. The trigger then finds no open session and inserts no row. The Worker sends
the returned sessions after the batch (`remoteSessionEndPush`, with `ctx.waitUntil`).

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

The host truth sync of the ended hosts runs after the row write, also when the write fails.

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

- An isolate that stops after the D1 commit and before the push loses the event. The session is
  ended in D1, so each later check with the account service refuses it. A home that trusts the
  session from a snapshot can still let it resume until the next check. `#endObjectSession` with
  the HostState source already has this gap with the mode `off`.
- When the push fails and the fallback D1 write also fails, the failed home does not get the event.
  The Worker logs "Pushed auth events could not be kept in D1."
- The Worker sends the push for the HostState source. The HostState object does not send it.
- The E2E has no HostState object, so it does not run `#endObjectSession`.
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
- Mode `off`: the rows are written and delivered as before, and Signal journals nothing.
