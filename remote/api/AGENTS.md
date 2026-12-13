# `remote/api`

The Remote API is the Signal service. It verifies remote tickets, issues resume tokens and TURN
credentials, and relays WebRTC signalling between peers. The optional Team relay passes encrypted
Team traffic between two dedicated data sockets. Both control peers must opt in and the client must
request the relay for its own connection. Never send a grant in a URL. Never log or persist grants,
keys or frames. Close the pair and cancel unused grants when either control peer leaves, changes or
loses access. Do not send Team data on the control sockets.

`POST /v1/slack/events` checks the OpenBot Slack
app's signature, reads only the app ID (`api_app_id`), the workspace ID (`team_id`), the
`url_verification` challenge, the event's `type`, `channel_type`, `thread_ts`, `bot_id` and
`subtype`, and the `user` elements of its rich text blocks that name an app by its bot ID (`B…`) (to
know whether it addresses OpenBot, never the text), and passes the body to the `ingress`
socket of the workspace's host in transit. For an `app_uninstalled` event it also reads `event_time`,
to ask the account service to release the workspace only for links older than the removal. `POST /v1/telegram/updates/<bot ID>` checks the bot's secret header, reads only the chat ID,
the callback query ID, a `/start <code>` link code, and the chat type, the entity types and whether the
message replies, is in a thread, or renames or leaves the chat (to know whether it can address
OpenBot, never the text), and passes the body to the `ingress` socket of
the chat's host in the same way. When the account service answers that no host has the chat, a
direct message, a mention or a command gets one notice from Signal that the chat is not linked, at
most once a day for each chat (`status.messaging.telegramNotLinked`). When the account service refuses a
`/start <code>` link, or does not answer, Signal does not pass that update on. It posts one reason in
the chat instead, at most once in 30 s for each chat and reason: a generic text in a group (the try-again
text when the account service did not answer), and the reason (another account, the chat limit, an
expired code, or try again later) in a direct chat
(`status.messaging.telegramLink*`). `POST /v1/github/events` checks the OpenBot GitHub App's signature,
reads only the installation ID and the repository ID, and passes the body to the `ingress` socket of
every host whose GitHub route names the repository. Do not log these bodies, and do not read more of them. The one store
is `src/ingress-queue.ts`: for a hosted server that sleeps, and for the `/start` update of a Telegram
chat that was just linked to a host, it keeps an event in memory only, sealed to the host's queue key
before it is queued, for at most 10 minutes. Never keep a body that is not
sealed, and never write the queue to disk. Hosts
trust a delivery because Signal checked the signature or the secret; never remove those checks.

A home that does not hold the route sends a webhook, Slack event or Telegram update once to the home
that the account service names (`src/ingress-forward.ts`). It sends the body unchanged and only the
provider signature headers, signed with a key derived from `REMOTE_SESSION_SECRET`. The target checks
the forward signature and the 60 s clock window before it reads the body as a forward, and never
forwards it again. Keep the Slack signature and Telegram secret checks on the target: the forward
signature does not replace them. Never forward to a URL that is not HTTPS, and never log a forwarded path, body or header.

Signal holds the Telegram bot tokens: a host that had one could read and post in every chat. Never
put a bot token in a frame, a log, an error message or a result. A host calls the Bot API only
through `telegram-call`, and `src/protocol.ts` accepts only the methods and the parameters of
`TelegramCallParams`, with strict objects. Do not add a method or a key there without the same
change in the contract. `src/signal-service.ts` allows a call only into a chat routed to that socket,
and an answer only to a callback query delivered to it. A result has only the reduced fields of
`TelegramCallResult`. Files go through short signed tokens (`TelegramFileTokens`); an upload token
works once.

Signal also relays Apple Watch requests. `POST /v1/watch/request` reads only the watch ticket
claims, the timestamp and the proof, and passes the request to the `ingress` socket of the ticket's
host in transit (`watch-delivery`). The request and the reply are sealed between the watch and the
host. Signal never opens them, never queues, keeps or logs them, and never logs a watch ticket or a
proof. Keep the ticket, clock, proof, revoked epoch and revoked membership checks before a delivery.

Signal also holds the OpenBot Discord bot. `src/discord-gateway.ts` holds the bot token and the
Gateway connection; `src/discord-events.ts` turns a Gateway event into a delivery for the `ingress`
socket of the guild's host; `src/discord-api.ts` makes the typed Discord calls of `POST
/v1/discord/api` for a host, only in the guilds routed to its socket. Never log the bot token, a
`discord-session` token, an interaction token, a message's content or Discord's error text. Never
let a host call Discord in a guild or channel that is not routed to its socket.

Signal also holds the client secret of the OpenBot Google sign-in app (`src/google-oauth.ts`). A host
sends only its two Google token requests (`POST /v1/google/oauth/token`, with its remote host ticket):
the code exchange and the refresh. Signal adds the secret and returns Google's answer. Never log the
request, the code, a token, the secret or Google's answer, never store them, and never accept another
grant type, another client ID or a redirect that is not the host's loopback `/mcp-auth` address.

- The message shapes come from `@openbot/contracts/signal-protocol`. `src/protocol.ts` only
  re-exports them for the server. Change them there, and keep released messages compatible.
- `src/tokens.ts` holds the secrets. Compare secrets in constant time (`timingSafeEqual`), and keep
  the TTL limits. Never log a ticket, a token, a Slack, Discord, Telegram or GitHub route ticket, a request
  or update body, a bot token, a Google code or token, a file or upload token, a TURN credential, or a secret from
  `src/config.ts`. Log only the error
  message, as `src/app.ts` does.
- This project uses Bun types. Keep them inside `remote/api`; root `scripts/**` and Electron main
  use Node types. See [check design notes](../../docs/development-checks.md#check-coverage).
- `remote/scripts/update.ts` recreates the live coturn container. Do not run it as a check.
- `bun run test:signal` starts this service with throwaway secrets and checks the secret and
  authentication rules above over real HTTP and WebSocket. CI runs it when `remote/` changes.
