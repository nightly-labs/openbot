# Truth switch add-backs

The truth switches move reads and writes from the main D1 database to Durable Objects. Some of
them also add main D1 queries: outbox batches, copies from the objects, directory misses and
member notices. This page measures these add-backs on a local stack and projects them to the
production peak.

## Result

There are two cadences:

- **Alarm (realistic).** The objects copy at the production alarm cadence: one HostState copy
  carries all the changes of its host in 5 min, and the object copies stay warm.
- **Event (upper bound).** Each event pays one copy, and each host list misses the object copy.

`TRUTH_ADD_BACK_CUTS` (see [Add-back cuts](host-truth-shadow.md#add-back-cuts)) has seventeen cuts:
`ticket`, `flush`, `notices`, `start`, `owner`, `batch`, `activity`, `list`, `members`, `list-store`, `hosted-list`, `claim`, `hosted-lifecycle`, `credits`, `register`, `ingress` and `ticket-host`. The members `host-d1-shadow`, `host-d1-compare` and `host-d1-read` are not cuts (see
[Host D1 mode](host-d1.md#mode)). "ticket + flush" is
the state of PR #24473. "All cuts" is the value `ticket,flush,notices,start,owner,batch,activity,list,members`,
with `AUTH_EVENT_PUSH` `on`, which the `notices` and `members` cuts need.

| All switches together, alarm cadence (realistic) | Today | 10x |
| --- | ---: | ---: |
| No cuts (`allSwitches`) | 3,789 | 37,890 |
| ticket + flush (`allSwitchesCuts`) | 1,920 | 19,200 |
| All cuts (`allSwitchesAllCuts`) | 701 | 5,550 |
| ticket + flush, primary-labeled only (replica reads free) | 1,242 | 12,420 |
| All cuts, primary-labeled only (replica reads free) | 226 | 812 |

| Event cadence (upper bound) | Today | 10x |
| --- | ---: | ---: |
| No cuts | 5,170 | 51,700 |
| ticket + flush | 2,931 | 29,310 |
| All cuts | not measured | not measured |

All values are q/min of primary-equivalent queries. The primary-labeled rows are computed by hand:
the combined rows minus the replica-labeled reads (session check 474 today, 4,736 at 10x; session
start 204 before the `start` cut).

### Rows that stay, alarm cadence

Each row is q/min of primary-equivalent queries for all switches together. "Before" is
ticket + flush, "after" is all cuts. The source is where the statements come from.

| Row | Statements and source | Cut | Today before | Today after | 10x before | 10x after | Not confirmed |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `checkFirst` | 0.4: the session directory owner read on a replica (`sessionTokenOwner`, `session-directory.ts`). Copy: `UPDATE auth_sessions SET last_used_at` from the AccountLive activity copy (`#copyActivity`, `account-live-object.ts`) | `owner` (directory read on a colo hit), `activity` (copies) | 653 | 545 | 6,526 | 4,848 | Colo hit rate: the local run has 0 hits, because each check user is new |
| `extensionList` | Before: 0.6, a primary read on an object miss of the extension sign-in list. After: 0, the miss reads a replica from the D1 bookmark of the last sign-in write (`#missDatabase`, `extension-sign-in.ts`), as the list with the mode off does | `list` | 79 | 0 | 788 | 0 | Each request is a miss (upper bound) |
| `sessionStart` | 0.4: `auth_sessions` `token_hash IN json_each` replica read (`#authSessionOwners`, `remote-control-plane.ts`) | `start` | 204 | 0 | 2,040 | 0 | The owner is in the directory of the location |
| `register` | Before: 6 member notice statements (`#serversChanged`: 1 `INSERT remote_auth_events`, 3 delivery and 2 retry `UPDATE`s). After: 0.85 HostState resync reads. The `members` cut gets the active members from HostState (`readTruthMembers`), not with the primary read of `remote_memberships` (the `usersSql` of `#activeMembersChanged`, 1 a register before this cut) | `notices`, `members` | 472 | 59 | 4,715 | 585 | Signal stores the notice (`OpenBot-Auth-Event-Stored: 1`); 3 members per host |
| `alarmFlush` | 1 `COPY_SESSIONS` statement for each HostState copy (`flushHostTruthOutbox`, `host-truth-outbox.ts`) | `batch` | 512 | 97 | 5,116 | 117 | 3,650 active hosts; rows per window under 100 |
| **Total** | | | **1,920** | **701** | **19,200** | **5,550** | |

The `batch` and `activity` rows do not scale by 10. A `HostCopySink` shard writes one statement for
each window of 2 s. With `n` copies a second on one shard, the statements per minute are
`60n / (1 + 2n)`, and they cannot go above 30 a minute for each of the 4 shards (120 a minute for each
sink). Thus the 10x values are 117 (alarm copy) and 112 (activity copy in `checkFirst`), not 970 and 720.

### Gap to the target

The target is about 6,000 q/min at 10x. All cuts give 5,550, so they stay 450 below the target.
4,736 of the 5,550 is the directory owner read of the session check (0.4 × 11,840 checks a minute at
10x). The `owner` cut removes it when the colo Cache API has the owner of the token. The local run
has no colo hits (each check user is new), so 5,550 is the worst case, and the target does not need
colo hits. The production hit rate is not measured.

These steps closed the gap with no dependence on the hit rate. The product decisions give more room:

- **Member list from HostState** (done with the `members` cut, −688 at 10x): the server list notice
  of a register or rename gets the active members from HostState in `MEMBERSHIP_TRUTH_MODE` `read`.
  A logo, appearance or plan change keeps the D1 read. Measured on 2026-12-06.
- **Extension list miss** (done with the `list` cut, −788 at 10x): the miss reads a D1 replica from
  the bookmark of the last sign-in write. D1 stays the truth of the list, so a replica read is
  permitted. Measured on 2026-12-06.
- **Product decision: an owner in the token** (about −4,736 at 10x): a session token that carries
  its user and sign-in ID, signed by the Worker, makes the directory read unnecessary. This changes
  the token format for each client, so it needs a client release and the support window of 60 days.
- **Product decision: a global owner directory object** (about −4,736 at 10x): one object sharded by
  token hash holds the owners. It adds one object call to each first check in an isolate and a new
  class.

The main D1 primary gap that was measured at the 2026-12-04 peak (11,477 q/min) gives a residual of
4,253 q/min (42,530 at 10x) after all switches. That residual did not include add-backs. The gap
analysis already kept about 118 q/min of the session check for directory misses, so subtract 118
(1,180 at 10x) to prevent a double count. The gap analysis is in the working notes of that
measurement, not in this repository (not confirmed here).

## Table

"Per event" is the extra primary-equivalent queries for one event: primary queries plus 0.4 times
the replica-labeled reads. "Copies" are the queries of the object copy that the event causes. Each
row gives today q/min before and after the cuts `ticket` and `flush`. 10x is 10 times the today
value. The effect of the other seven cuts is in [Rows that stay](#rows-that-stay-alarm-cadence).

| Switch | Event | Per event | Alarm before | Alarm after | Event before | Event after | Method | Not confirmed |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| A3 + A6 (interim, before B1) | session start | 0.4 | 204 | 204 | 204 | 204 | `hostRead` − `baseline` | Replica share 0.4 |
| A3 + A6 (interim) | session end | 0.85 | 315 | 315 | 315 | 315 | HostState resync reads, primary | One resync per change |
| A3 + A6 (interim) | host register | 0.85 | 59 | 59 | 55 | 55 | HostState resync reads, primary | One resync per change |
| B1 `HOST_TRUTH_SOURCE=object` | host list | 0.6 cold, 0 warm | 0 | 0 | 646 | 646 | The keyHandovers host list read of a cold object has no bookmark, so it reads the primary. With a warm object and an expired list copy (`hostListExpired`) the add-back is 0 | Share of cold objects in production |
| B1 | host ticket | 0 | 0 | 0 | 0 | 0 | The first PR run gave 0.4 per event (102 q/min). The 2026-12-06 runs give 0 | Warm objects only |
| B1 | session start | 0.4 | 204 | 204 | 204 | 204 | Replica `token_hash IN json_each` read. Net −0.8 per event | Replica share 0.4 |
| B1 | session ticket | 0.8, 0 with `ticket` | 1,358 | 0 | 1,358 | 0 | 2 replica reads (account, sign-in owner). The `ticket` cut answers from the objects | Object hit rate in production |
| B1 | session start + end copies (event cadence) | 2, 1 with `flush` | – | – | 1,762 | 881 | `COPY_SESSIONS` and `END_EVENTS` for each event (the 0.4 read is in the session start row) | One copy per change (upper bound) |
| B1 | alarm copy (`alarmFlush`) | 2, 1 with `flush` per copy | 1,023 | 512 | – | – | One copy for each host with changes in 5 min: 512 copies/min | 3,650 active hosts; Poisson changes |
| B1 | host register | 0.85 | 59 | 59 | 55 | 55 | HostState resync reads | One resync per change |
| B2 `SESSION_TRUTH_SOURCE=object` | session check (first use) | 0.4 | 474 | 474 | 474 | 474 | One token directory read with a replica label per check | Check rate 1,184/min (G1 + G11); overlap of about 118 with the gap analysis |
| B4 `ACTIVITY_TRUTH_MODE=object` | session check (first use of the day) | copies 1 | 179 | 179 | 179 | 179 | Copy write `UPDATE auth_sessions SET last_used_at` from the AccountLive alarm | Day-first uses 179/min |
| `HOST_LIST_COPY_MODE=on` | host register | 6 | 413 | 413 | 413 | 413 | 1 `INSERT remote_auth_events`, 3 delivery `UPDATE`s, 2 `next_attempt_at` `UPDATE`s, with 3 members per host | Grows with the members per host |
| `MEMBERSHIP_TRUTH_MODE=read` | session end | 0.85 | 315 | 315 | 315 | 315 | HostState resync reads | One resync per change |
| `MEMBERSHIP_TRUTH_MODE=read` | host register | 0.85 | 59 | 59 | 55 | 55 | HostState resync reads | One resync per change |
| `EXTENSION_SIGN_IN_LIST_MODE=object` | extension sign-in list | 0.6 | 79 | 79 | 79 | 79 | An object miss reads the primary, not a replica | Each request is a miss |

In the event cadence, the session start copy is 1,224 before and 714 after (2 then 1 statements plus
the 0.4 read), and the session end copy is 742 before and 371 after. The combined rows add to less
than the single rows, because B1, A3 + A6 and `MEMBERSHIP_TRUTH_MODE=read` share the same HostState
resync.

The other cuts change these rows:

- `start` removes the 0.4 of the B1 session start row (204 to 0).
- `owner` removes the 0.4 of the B2 session check row on a colo hit. The local run has no hits.
- `activity` moves the B4 copy of 179 a minute to `HostCopySink` windows: 72 today, 112 at 10x.
- `notices` removes the 6 statements of the `HOST_LIST_COPY_MODE=on` row when Signal stores the
  notice. 1 primary read of the active members stays (69 today) without the `members` cut.
- `batch` moves the alarm copy of 512 a minute to `HostCopySink` windows: 97 today, 117 at 10x.
- `list` makes the extension list miss read a replica, so the `EXTENSION_SIGN_IN_LIST_MODE=object`
  row goes from 79 to 0.
- `members` gets the active members of the register notice from HostState, so the primary read of
  69 a minute that `notices` keeps goes to 0. A logo, appearance or plan change keeps the D1 read.

## Cuts that were checked and not made

- **B1 host list on the primary.** A cold HostState has no bookmark before its first list read, so
  the read uses `first-primary`. A replica read without a bookmark can put an old list in the list
  copy for 10 min after a change. The alarm cadence shows that a warm object adds nothing, so the
  primary read stays.
- **Longer copy interval.** The documented lag limit of the D1 copy is 5 min (see
  [Readers of the D1 copy](host-truth-shadow.md#readers-of-the-d1-copy)), so the copy interval
  stays at 5 min.
- **HostState resync.** A member change or session end makes HostState read its members again
  (0.85 per change, about 585 at 10x). A resync from its own rows can keep a revoked member that
  the object did not see. Not changed.
- **B2 directory read on each check.** A longer colo cache of the owner is not a risk to
  revocation, because AccountLive still checks the sign-in. The owner entry already lives 7 days, so
  more time does not add hits. Only the two product decisions in
  [Gap to the target](#gap-to-the-target) remove the read on a miss.
- **A D1 fallback after a truth switch.** Not made: the developer decided that a switched read uses
  a cache of 60 s or less, else 503.

## Method

`apps/auth-api/scripts/truth-add-backs-e2e.ts` starts the local stack of the
[scale step load test](scale-step-load-test.md) (`apps/auth-api/scripts/scale-step-stack.ts`) once
for each profile. The probe Worker counts each D1 query by route, database, origin, access and
statement text. Queries from Durable Objects, alarms and outbox flushes have the origin `objects`.

- Each profile has the production vars, with the switch vars of that profile.
  `SESSION_TRUTH_COMPARE_SAMPLE`, `HOST_TRUTH_SAMPLE` and `TICKET_TRUTH_SAMPLE` are `1000000` in
  each profile, so random sampled compares do not add noise. Their production cost is in the gap
  baseline. The profiles `hostObjectCuts` and `allSwitchesCuts` also set `TRUTH_ADD_BACK_CUTS` to
  `ticket,flush`. The profile `allSwitchesAllCuts` sets all eight cuts.
- Each event runs for 20 users. A cold host ticket and a cold member list run first, so that the
  later events find warm HostState objects. The cold costs are in the report, with no rate.
- Event cadence (`--cadence=event`): after each event batch, the probe forces
  `HostState.flushTruth()` for each host and the AccountLive activity copy for each user
  (`/__scale/copy`). Thus each HostState event pays one copy. The AccountLive copy runs only once
  per user in a profile, because the object waits `ACTIVITY_COPY_GAP_MS` after its last copy. Thus
  only the first session check of a user pays the B4 copy, and the later check events and logout
  pay none. Production also copies the activity once per user per day, so the B4 row uses the rate
  of the first check of the day only.
- Alarm cadence (`--cadence=alarm`): the session events get no copy of their own. After the
  `sessionEnd` batch, and before a member change forces a copy, the probe forces one copy for each
  host. That copy carries all the queued changes of the host (`alarmFlush`). The host list rate goes
  to `hostListExpired`: a warm object whose list copy is older than its 10 min check
  (`/__scale/age`).
- The copy rate is `H × (1 − e^(−5c/H)) / 5` copies per minute, with `H` = 3,650 active hosts (from
  [host state durable object](host-state-durable-object.md), not confirmed) and `c` = 881 session
  starts and ends per minute. It assumes Poisson changes and at most one copy for each host in 5 min:
  512 copies/min. With more hosts, the rate goes up to `c`.
- A write is grouped by its verb, table and first `SET` column. A read is grouped by its full text.
  The events phase and the copies phase are compared on their own, so a write that moves from the
  request to a copy is an add-back.
- An add-back is a class whose count per event in the profile is more than in the reference by
  at least 0.25. A second baseline run (`baselineAgain`) measures the noise: 0.05 or less.
- The rate of each event is the production tail rate, scaled to 13,200 requests per minute. The
  session check rate is the G1 + G11 primary rate (1,184 q/min) divided by the G1 reads of one
  check in the baseline (1).
- Locally the Signal webhook host is `scale-step.invalid`, so each outbox delivery fails. The retry
  `UPDATE` replaces the delivery `UPDATE` at the same count. The scale stack answers a notice that
  asks to be stored (`OpenBot-Auth-Event-Store`) with `OpenBot-Auth-Event-Stored: 1`, as a new
  Signal does. Thus the `notices` cut writes no row.
- With `batch` or `activity`, the copies go through `HostCopySink`. The local run measures the
  statements of one window. The rate is `4 × 60r / (1 + 2r)` statements a minute, with `r` the copies
  a second on one of the 4 shards. This assumes that the shard key spreads the copies evenly.

`apps/auth-api/scripts/truth-add-back-cuts-e2e.ts` (`bun run test:truth-add-back-cuts`) checks that the
cuts keep the data correct. See [Add-back cuts](host-truth-shadow.md#add-back-cuts).

## Run it

```sh
node_modules/.bin/tsx apps/auth-api/scripts/truth-add-backs-e2e.ts --cadence=alarm
node_modules/.bin/tsx apps/auth-api/scripts/truth-add-backs-e2e.ts --cadence=event
node_modules/.bin/tsx apps/auth-api/scripts/truth-add-backs-e2e.ts --profiles=baseline,hostObject,hostObjectCuts
node_modules/.bin/tsx apps/auth-api/scripts/truth-add-backs-e2e.ts cleanup
```

Run it with Node: under Bun, Wrangler cannot forward the requests. The default cadence is `event`.
A full run takes about 8 minutes on one worker. Thus it is not in `check:api`. The reports are
`.openbot-build/truth-add-backs/report.json` (event) and `report-alarm.json` (alarm). The script exits
with a non-zero code when a request of an event gets a status that is not the expected status. The
report also keeps the Worker error logs of each profile.

## Limits

- The replica share 0.4 comes from the production role data of 2026-12-02. If the replica reads all
  go to replicas, the add-back is the primary-labeled part only.
- The alarm copy rate depends on the number of active hosts and on how changes spread over hosts
  (not confirmed). The event cadence is the upper bound.
- The `ticket` cut saves the reads only when the objects answer. A ticket that the objects do not
  answer uses the old path. The local run has warm objects; the production hit rate is not measured.
- The extension list row assumes that each request misses the object copy.
- The member notices of `HOST_LIST_COPY_MODE=on` grow with the members per host. The local seed has
  3 members per host.
- The `notices` cut saves the rows only when Signal answers `OpenBot-Auth-Event-Stored: 1`. An older
  Signal, or `AUTH_EVENT_PUSH` off, keeps the row for each host home. `AUTH_EVENT_PUSH` is on in
  production from 2026-12-06 and off in preview (see [auth event push](auth-event-push.md)), so
  the cut saves nothing in preview.
- A `HostCopySink` window of more than 100 rows writes more than one statement (100 binds for each
  query). The local windows have fewer rows. The production rows per window are not measured.
- The `owner` cut depends on the colo hit rate, which is not measured.
- The local object of the check users is not synced. Each cold check reads 3 sync statements in
  each profile, so they cancel out.
