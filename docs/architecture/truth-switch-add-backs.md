# Truth switch add-backs

The truth switches move reads and writes from the main D1 database to Durable Objects. Some of
them also add main D1 queries: outbox batches, copies from the objects, directory misses and
member notices. This page measures these add-backs on a local stack and projects them to the
production peak.

## Result

| | Today (q/min) | 10x (q/min) |
| --- | ---: | ---: |
| All switches together (`allSwitches` profile) | 5,276 | 52,760 |
| Only primary-labeled queries (replica share 0) | 3,138 | 31,380 |
| Sum of the single switch rows | 5,650 | 56,500 |
| Stage A3 + A6 alone (before B1) | 578 | 5,780 |

The main D1 primary gap that was measured at the 2026-12-04 peak (11,477 q/min) gives a residual of
4,253 q/min (42,530 at 10x) after all switches. That residual did not include add-backs. With the
add-backs, the residual becomes about 9,529 q/min today and about 95,290 q/min at 10x. The 10x limit
is 11,500 q/min. The gap analysis already kept about 118 q/min of the session check for directory
misses, so subtract 118 (1,180 at 10x) to prevent a double count.

The gap analysis is in the working notes of that measurement, not in this repository (not
confirmed here).

## Table

"Per event" is the extra primary-equivalent queries for one event: primary queries plus 0.4 times
the replica-labeled reads. "Copies" are the queries of the object copy that the event causes.

| Switch | Event | Extra primary q per event | Today q/min | 10x q/min | Method | Not confirmed |
| --- | --- | ---: | ---: | ---: | --- | --- |
| A3 + A6 (interim, before B1) | session start | 0.4 | 204 | 2,040 | `hostRead` − `baseline` | Replica share 0.4 |
| A3 + A6 (interim) | session end | 0.85 | 315 | 3,153 | HostState resync reads, primary | One resync per change |
| A3 + A6 (interim) | host register | 0.85 | 59 | 585 | HostState resync reads, primary | One resync per change |
| B1 `HOST_TRUTH_SOURCE=object` | host list | 0.6 | 646 | 6,463 | `hostObject` − `baseline`; the keyHandovers host list read moves from replica to primary | Why the read goes to the primary; each request is a miss |
| B1 | host ticket | 0.4 | 102 | 1,020 | Replica host row read | Replica share 0.4 |
| B1 | session start | 0.4 + copies 2 | 1,224 | 12,238 | Copies: `COPY_SESSIONS` and `END_EVENTS` writes in the flush; 0.4: replica `token_hash IN json_each` read. Net −0.8 per event | One flush per change (upper bound) |
| B1 | session ticket | 0.8 | 1,358 | 13,584 | 2 replica reads. Net +0.4 per event | Replica share 0.4 |
| B1 | session end | copies 2 | 742 | 7,419 | Flush writes. Net −0.15 per event | One flush per change (upper bound) |
| B1 | host register | 0.85 | 59 | 585 | HostState resync reads | One resync per change |
| B2 `SESSION_TRUTH_SOURCE=object` | session check (first use) | 0.4 | 474 | 4,736 | `sessionObject` − `baseline`; one token directory read with a replica label per check | Check rate 1,184/min (G1 + G11); G11 is a session check; overlap of about 118 with the gap analysis |
| B4 `ACTIVITY_TRUTH_MODE=object` | session check (first use of the day) | copies 1 | 179 | 1,790 | Copy write `UPDATE auth_sessions SET last_used_at` from the AccountLive alarm | Day-first uses 179/min (166 last-use writes + about 13 watch tickets) |
| `HOST_LIST_COPY_MODE=on` | host register | 6 | 413 | 4,130 | 1 `INSERT remote_auth_events`, 3 delivery `UPDATE`s, 2 `next_attempt_at` `UPDATE`s, with 3 members per host | Grows with the members per host |
| `MEMBERSHIP_TRUTH_MODE=read` | session end | 0.85 | 315 | 3,153 | HostState resync reads | One resync per change |
| `MEMBERSHIP_TRUTH_MODE=read` | host register | 0.85 | 59 | 585 | HostState resync reads | One resync per change |
| `EXTENSION_SIGN_IN_LIST_MODE=object` | extension sign-in list | 0.6 | 79 | 788 | An object miss reads the primary, not a replica | Each request is a miss |

`allSwitches` rows: session check 653, host list 646, extension list 79, host ticket 102, session
start 1,224, session ticket 1,358, session end 742, host register 472. The single rows add to more
than the combined profile, because B1, A3 + A6 and `MEMBERSHIP_TRUTH_MODE=read` share the same
HostState resync.

## Method

`apps/auth-api/scripts/truth-add-backs-e2e.ts` starts the local stack of the
[scale step load test](scale-step-load-test.md) (`apps/auth-api/scripts/scale-step-stack.ts`) once
for each profile. The probe Worker counts each D1 query by route, database, origin, access and
statement text. Queries from Durable Objects, alarms and outbox flushes have the origin `objects`.

- Each profile has the production vars, with the switch vars of that profile.
  `SESSION_TRUTH_COMPARE_SAMPLE`, `HOST_TRUTH_SAMPLE` and `TICKET_TRUTH_SAMPLE` are `1000000` in
  each profile, so random sampled compares do not add noise. Their production cost is in the gap
  baseline.
- Each event runs for 20 users. After the event batch, the probe forces `HostState.flushTruth()`
  for each host and the AccountLive activity copy for each user (`/__scale/copy`). Thus each
  HostState event pays one copy. This is an upper bound: production alarms put more changes in one
  flush. The AccountLive copy runs only once per user in a profile, because the object waits
  `ACTIVITY_COPY_GAP_MS` after its last copy. Thus only the first session check of a user pays the
  B4 copy, and the later check events and logout pay none. Production also copies the activity once
  per user per day, so the B4 row uses the rate of the first check of the day only.
- A cold host ticket and a cold member list run first, so that the later events find warm
  HostState objects. The cold costs are in the report, with no rate.
- A write is grouped by its verb, table and first `SET` column. A read is grouped by its full text.
  The events phase and the copies phase are compared on their own, so a write that moves from the
  request to a copy is an add-back.
- An add-back is a class whose count per event in the profile is more than in the reference by
  at least 0.25. A second baseline run (`baselineAgain`) measures the noise: 0.15 or less.
- The rate of each event is the production tail rate, scaled to 13,200 requests per minute. The
  session check rate is the G1 + G11 primary rate (1,184 q/min) divided by the G1 reads of one
  check in the baseline (1).
- Locally the Signal webhook host is `scale-step.invalid`, so each outbox delivery fails. The retry
  `UPDATE` replaces the delivery `UPDATE` at the same count.

## Run it

```sh
node_modules/.bin/tsx apps/auth-api/scripts/truth-add-backs-e2e.ts
node_modules/.bin/tsx apps/auth-api/scripts/truth-add-backs-e2e.ts --profiles=baseline,hostObject
node_modules/.bin/tsx apps/auth-api/scripts/truth-add-backs-e2e.ts cleanup
```

A full run takes about 6 minutes on one worker. Thus it is not in `check:api`. The report is
`.openbot-build/truth-add-backs/report.json`. The script exits with a non-zero code when a request of
an event gets a status that is not the expected status. The report also keeps the Worker error logs
of each profile.

## Limits

- The replica share 0.4 comes from the production role data of 2026-12-02. If the replica reads all
  go to replicas, the add-back is the primary-labeled part only (3,138 q/min today).
- The copy rows assume one flush per change. Production alarms batch changes per host, and a flush
  has 2 statements for any batch size. The real B1 and B4 copy cost is less.
- The host list and extension list rows assume that each request misses the object copy.
- The member notices of `HOST_LIST_COPY_MODE=on` grow with the members per host. The local seed has
  3 members per host.
- The local object of the check users is not synced. Each cold check reads 3 sync statements in
  each profile, so they cancel out.
