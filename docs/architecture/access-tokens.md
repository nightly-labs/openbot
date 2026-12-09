# Access tokens

An access token (`oba1.<payload>.<signature>`) is a short-lived bearer token for the account API.
A client gets one with `POST /v1/auth/access-token` and its session token. The payload has the
auth session ID, the user ID, the issue time and the expiry. The Worker signs it with a key that it
derives from `SITE_REPORT_HASH_SECRET`.

## Lifetime

The Worker var `ACCESS_TOKEN_LIFETIME_MINUTES` sets the lifetime.

| Value | Lifetime |
| --- | --- |
| not set | 10 min |
| an integer from 10 to 30 | that number of minutes |
| any other value (empty, `9`, `31`, `20.5`, text) | 10 min |

The expiry is never later than the expiry of the auth session.

All released clients use the shared client `AccountAccessTokens`
(`packages/team-client/src/account-access-token.ts`, since #18685 on 2026-11-28). It keeps a token
for 80% of its life (`expiresAt - issuedAt`), and for at most 1 h. So a longer lifetime needs no
client change:

| Lifetime | New token after | Token requests in 1 h at 1 request each 30 s |
| --- | --- | --- |
| 10 min | 8 min | 8 |
| 30 min | 24 min | 3 |

`bun run test:account-access-token` checks both rows with the real client.

Clients that use the shared client: desktop (`src/main/central-auth-manager.ts`), mobile
(`apps/mobile/src/features/auth/api/account-fetch.ts`) and the Chrome extension (through
`RemoteTeamDirectoryClient` in `packages/team-client/src/remote-directory.ts`). The web client uses
the session cookie and gets no access tokens.

## Revocation

A revoked sign-in must stop working in 60 s or less with each lifetime. The signature check alone
never accepts a token: each path also reads the auth session.

| Path | Check | Refuses a revoked token |
| --- | --- | --- |
| Account API routes (`requestUser`) | `authenticateSessionId`: the session cache, which reads the change list, or in `read` mode the session truth object with its change guard | in 60 s or less |
| `POST /v2/remote/sessions/<id>/ticket` | `checkAccessToken`, then `findSignedInSession` in D1 | at once |
| Live socket upgrade (`/v1/live`) | `authenticateSessionId` | in 60 s or less |
| Live ticket request on an open socket | `findSignedInSession` in D1 | at once |
| Open live socket | revoke push, see [Account live socket](account-live.md#revoke-push) | at once for a revoke by the Worker; at the next `*/1` cron run for a direct D1 write |
| Expired token (any route) | signature and expiry only, returns 401 `access_token_expired` | not a revocation check |

`bun run test:access-token-revoke` runs these paths on a local Worker with a 30 min lifetime. It
revokes one sign-in by logout and one by a direct D1 write, and records how long each path took to
refuse the old token. The report is in `.openbot-build/access-token-revoke/report.json`. A local run
on 2026-12-05 measured: after a sign-out, all paths refused in less than 60 ms, and the sockets
closed in 40 ms (access token) and 1 s (session token). After a direct D1 write, `/v1/me` refused
after 29 s, the upgrade at once after that, and the socket closed 41 ms after the cron run.

The 60 s bound of the session cache comes from its change list (`session-cache.ts`). An isolate
reads the list again after 30 s, and reads it from the D1 primary when its last primary read is
60 s old or older. A replica read uses the bookmark of the last primary read, so it is never older
than that read. With `SESSION_FEED_SHARED` `on`, one isolate in a location reads the list for all
of them, with the same bound. See [Shared session change feed](session-feed-shared.md).

## Switch

Do the switch only while `SESSION_TRUTH_MODE` is not `off`. With `off`, no revoke push
occurs, and an open live socket of a revoked sign-in stays open until it closes for another reason.
The request checks above still refuse the token.

1. Set `ACCESS_TOKEN_LIFETIME_MINUTES` to `"30"` in the `vars` of the target environment in
   `apps/auth-api/wrangler.jsonc`. No environment has it now. `env.test` and `env.preview` have
   `SESSION_TRUTH_MODE` set to `off`, so they stay at 10 min.
2. Deploy through the normal release workflow.
3. Each client gets a 30 min token at its next refresh. Tokens issued before stay valid until their
   own expiry.

## Rollback

Remove `ACCESS_TOKEN_LIFETIME_MINUTES` from the `vars` (or set it to `"10"`) and deploy. New tokens
get 10 min again. Tokens issued before the rollback stay valid until their own expiry, at most
30 min. No client change and no data change is necessary.
