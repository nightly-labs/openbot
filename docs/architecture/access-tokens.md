# Access tokens

An access token (`oba1.<payload>.<signature>`) is a short-lived bearer token for the account API.
A client gets one with `POST /v1/auth/access-token` and its session token. The payload has the
auth session ID, the user ID, the issue time and the expiry. The Worker signs it with a key that it
derives from `SITE_REPORT_HASH_SECRET`.

## Lifetime

The Worker uses a longer default only when it can check sessions through `AccountLive` in read mode.
The Worker variable `ACCESS_TOKEN_LIFETIME_MINUTES` can override the default.

| Value | Lifetime |
| --- | --- |
| unset with `SESSION_TRUTH_MODE=read` and an `ACCOUNT_LIVE` binding | 60 min |
| unset in all other cases | 10 min |
| an integer from 10 to 60 | that number of minutes |
| any other value (empty, `9`, `61`, `20.5`, text) | 10 min |

The expiry is never later than the expiry of the auth session.

All released clients use the shared client `AccountAccessTokens`
(`packages/team-client/src/account-access-token.ts`, since #18685 on 2026-11-28). It keeps a token
for 80% of its life (`expiresAt - issuedAt`), and for at most 1 h. So a longer lifetime needs no
client change:

| Lifetime | New token after | Token requests in 1 h at 1 request each 30 s |
| --- | --- | --- |
| 10 min | 8 min | 8 |
| 60 min | 48 min | 2 |

`bun run test:account-access-token` checks both rows with the real client.

If a token request returns 429, 500 or 503 with a delay in `Retry-After`, the client waits
before it requests a token for that session again. It accepts whole seconds up to 5 minutes.
Other sessions can still get tokens. The client can use the current access token until it
expires. Then it uses the session token. A 401 on refresh clears the old access token.
The client ignores a late token reply after sign-out.

Clients that use the shared client: desktop (`src/main/central-auth-manager.ts`), mobile
(`apps/mobile/src/features/auth/api/account-fetch.ts`) and the Chrome extension (through
`RemoteTeamDirectoryClient` in `packages/team-client/src/remote-directory.ts`). The web client uses
the session cookie and gets no access tokens.

The host sends its session token for `POST /v2/hosting/servers/<serverId>/activity`.
The route requires that token. This avoids a rejected report, a retry and a new access token
for the next account request. Other hosting routes keep their existing token rules.

## Revocation

A revoked sign-in must stop working in 120 s or less with each lifetime. The signature check alone
never accepts a token: each path also reads the auth session.

| Path | Check | Refuses a revoked token |
| --- | --- | --- |
| Account API routes (`requestUser`) | `authenticateSessionId`: the session cache, which reads the change list, or in `read` mode the session truth object with its change guard | in 120 s or less |
| `POST /v2/remote/sessions/<id>/ticket` | `checkAccessToken`, then `findSignedInSession` in D1 | at once |
| Live socket upgrade (`/v1/live`) | `authenticateSessionId` | in 120 s or less |
| Live ticket request on an open socket | `findSignedInSession` in D1 | at once |
| Open live socket | revoke push, see [Account live socket](account-live.md#revoke-push) | at once for a revoke by the Worker; at the next `*/1` cron run for a direct D1 write |
| Expired token (any route) | signature and expiry only, returns 401 `access_token_expired` | not a revocation check |

`bun run test:access-token-revoke` runs these paths on a local Worker with a 60 min lifetime. It
revokes one sign-in by logout and one by a direct D1 write, and records how long each path took to
refuse the old token. The report is in `.openbot-build/access-token-revoke/report.json`. A local run
on 2026-12-05 measured: after a sign-out, all paths refused in less than 60 ms, and the sockets
closed in 40 ms (access token) and 1 s (session token). After a direct D1 write, `/v1/me` refused
after 29 s, the upgrade at once after that, and the socket closed 41 ms after the cron run.

The 120 s bound of the session cache comes from its change list (`session-cache.ts`). An isolate
reads the list again after 30 s, and reads it from the D1 primary when its last primary read is
120 s old or older (110 s with `SESSION_FEED_SHARED` `on`). A replica read uses the bookmark of the last primary read, so it is never older
than that read. With `SESSION_FEED_SHARED` `on`, one isolate in a location reads the list for all
of them, with the same bound. See [Shared session change feed](session-feed-shared.md).

## Deployment and rollback

The production configuration meets both conditions for 60 min. Test and preview use
`SESSION_TRUTH_MODE=off` and keep 10 min. Do not increase the lifetime when revocation push
is off. A revoked live socket can then stay open until another event closes it.

To restore 10 min, revert the default in `access-tokens.ts` and deploy the account Worker.
If the environment has space for a variable, you can also set `ACCESS_TOKEN_LIFETIME_MINUTES=10`.
Keep the session checks on. The new lifetime applies at the next token request.
Existing tokens keep their expiry and the same revocation checks.
