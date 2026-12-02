# Extension sign-in with the app

The Chrome extension can sign in without an email code: a signed-in OpenBot app (desktop, web
client or phone) approves the request by number matching.

## Flow

1. The extension makes a PKCE pair and sends `POST /v1/extension-sign-in/start`
   `{email, extensionId, clientChallenge}`. The account service stores a request and returns
   `{pollToken, number, expiresAt, pollIntervalMs}`. The extension shows `number`.
2. When the email has an account, the account service sends `{type: "sign-in-requests"}` over
   account live ([account-live.md](account-live.md)). The clients read
   `GET /v1/extension-sign-in/requests/` (web client: `/api/browser/extension-sign-in/requests`).
   The list has three numbers for each request: the right one and two others, in random order.
3. The user taps a number: `POST .../requests/<id>/answer {number}`. The right number approves the
   request. A wrong number blocks it, and the extension must start again.
   `POST .../requests/<id>/deny {snooze}` denies it; `snooze` is `null`, `1h`, `8h`, `24h` or `off`
   (until the user turns requests back on). `DELETE /v1/extension-sign-in/snooze` ends a snooze.
4. The extension sends `POST /v1/extension-sign-in/poll {pollToken}` each `pollIntervalMs`. After an
   approval, the first poll returns a one-time code, which the extension exchanges with its PKCE
   verifier at `/v1/mobile-auth/company/exchange`, the same as the web sign-in.

A new request for an account ends the pending requests of that account. A request lasts 5 minutes;
the code can be collected for 2 more minutes.

## Hidden requests

The start answer is the same for each email. When the email has no account, the account is snoozed,
or the account had 10 requests in the last hour, the request is stored with no account: no app shows
it, and its poll stays `pending` until it expires. So `start` does not tell which emails have an
account, and a person who knows an email cannot show more than 10 requests an hour.

## Rate limits

| Path | Limit | Key |
| --- | --- | --- |
| `start` | Cloudflare sign-in rate limit | source IP |
| `start` | 10 per 15 min | source IP (D1) |
| `start` | 5 per 15 min | email (D1) |
| `start` | 10 shown requests per hour | account (hidden after that) |
| `answer`, `deny`, unsnooze | 30 per 15 min | user (D1) |
| `poll` | Cloudflare ticket rate limit | source IP |

A limit returns 429 with `Retry-After`.

## Risk

A user who taps a number without reading has a 1 in 3 chance to approve a request that somebody
else started. The 10-per-hour limit, the 5-per-15-minutes email limit, the block after a wrong
number and the snooze keep the number of such prompts small. The prompt names the operating system
of the browser that asks.

## Data

D1 tables `extension_sign_in_requests` (migration 0099; poll token as a hash) and
`extension_sign_in_snoozes`. The daily retention task deletes requests one day after they expire and
snoozes when their time ends. `PRIVACY.md` lists the stored fields.
