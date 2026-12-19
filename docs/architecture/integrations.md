# Integrations and sign-in

This guide tells you how a sign-in reaches OpenBot, how a joined server signs in through the
computer of its user, and how to add a provider, an application or a connector. Each section has a
working example with real file paths.

- [How a sign-in reaches OpenBot](#how-a-sign-in-reaches-openbot)
- [Remote sign-in: the callback relay](#remote-sign-in-the-callback-relay)
- [Add a provider](#add-a-provider)
- [Add an application](#add-an-application)
- [Add a connector](#add-a-connector)
- [Add a Team API capability](#add-a-team-api-capability)
- [Test a sign-in through a joined server](#test-a-sign-in-through-a-joined-server)
- [What cannot be relayed](#what-cannot-be-relayed)

## How a sign-in reaches OpenBot

The computer that runs OpenBot keeps every grant. On a joined server, this is the host, not the
computer of the user who signs in. A sign-in uses one of these kinds:

| Kind | Example | On this computer | On a joined server |
| --- | --- | --- | --- |
| Loopback callback | URL MCP servers (`McpOAuth`), Codex browser sign-in, a page that an agent's CLI prints | The page sends the browser to `http://127.0.0.1:<port>/...`. The MCP listener uses port 28417 and takes the paths `/mcp-auth` and `/callback` ([`mcp-oauth-redirect-server.ts`](../../src/main/mcp-oauth-redirect-server.ts)). A sign-in on this computer registers `/callback` first: New Relic accepts a loopback page only on a common path such as `/callback` (#13216). A client that never finished a sign-in at `/mcp-auth` registers again. A sign-in that another computer opens (relay or live view) keeps `/mcp-auth`, because clients older than 0.70.0 take only that path. A server that refuses one path at registration gets the other. | The [callback relay](#remote-sign-in-the-callback-relay) (`sign-in-relay-v1`). MCP on an older host: the host's live view (`mcp-sign-in-v1`). |
| Device code | Codex (`codex-device`), Grok, Cline, Kimi, Muse, the GitHub connector | The user types a short code on the provider's page. Nothing comes back to OpenBot. | The host starts it and the client shows the code (`providers-v1` to `providers-v5`; Kimi `providers-v8` only). Muse: the relay opens its device page with no callback. GitHub: `connectors-v1`. |
| Pasted code | Claude on Linux (`cli` / `paste`), Cursor (`cli` / `link`) | The page shows a code, and the user pastes it into OpenBot. | The host starts it and the client takes the code (`providers-v3` to `providers-v5`). |
| CLI-owned browser login | Claude (`auth login`), Codex, Gemini (`acp-authenticate`) | The provider's CLI opens the browser and takes its own callback. | The relay (`provider/start`): the host captures the page, and the client sends the callback query to the CLI's listener on the host. Grok, Cursor and Cline: a code kind. Mistral: the host takes the page from Vibe (`acp-delegated`) and the client shows it as a link (`providers-v8` with `mistral-code-sign-in-v1`). |
| Deep link | Slack, Discord (`openbot://slack-workspace`, `openbot://discord-guild`), MCP fallback (`openbot://mcp-auth`) | A hosted page ends in an `openbot://` link, which reaches only the computer that opened it. | Slack and Discord: `connectors-v1`. The client sends the sealed grant on to the host that started the install. The browser client gets the grant from a return page of its own origin (`web-messaging-install.ts`). |
| Terminal | Pi | OpenBot opens the CLI in a terminal on the host ([`provider-terminal-login.ts`](../../src/backend/provider-terminal-login.ts)). | Sign in on the host. |
| Key or local session | API keys, 1Password, Bitwarden, Proton Pass | The user types a key or gives a CLI session. Proton Pass also signs in on Proton's web page. | Keys go to the host over the encrypted channel. Vault approval stays on the host. A Bitwarden session key works only on the computer that made it; a joined server gets an API key and the master password. Proton Pass: `password-managers-v1`; the client opens the host's sign-in page. |

The sign-in kinds of providers are in `ProviderSignIn` and `ProviderCodeSignIn` in
[`provider-drivers.ts`](../../src/backend/provider-drivers.ts). The kinds of applications are the
`auth` kinds of a catalog entry: `link`, `key` and `local`.

### How an MCP sign-in renews and ends

`McpOAuth` ([`mcp-oauth-provider.ts`](../../src/backend/mcp-oauth-provider.ts)) renews a token
before a thread start or a test, with no browser. The renewal calls `refreshAuthorization` of the
SDK, not `auth()`, so it never registers a new client. The answer of the token endpoint sets what
stays:

| Answer | Tokens | Client registration | Sign-in app, discovery | Row |
| --- | --- | --- | --- | --- |
| New token set | Replaced | Kept | Kept | Signed in |
| `invalid_grant` | Dropped | Kept | Kept | Sign-in needed (`lostAt`) |
| `invalid_client`, `unauthorized_client` | Dropped | Dropped | Kept | Sign-in needed (`lostAt`) |
| No network, a server error, a timeout | Kept | Kept | Kept | No change |

A dropped token is not handed to an agent: `accessToken` answers `null`. The IPC
`McpSignInState.needsSignIn` tells the panel to show the sign-in badge and the Sign in button with
no test. The frozen `mcp-sign-in-v1` wire keeps only `mcpServerId` and `signedIn`.

Sign-out and removal delete the local tokens first. Then OpenBot sends one best-effort RFC 7009
request per token, refresh token first, to the `revocation_endpoint` of the authorization server.
The request goes through `secureOAuthFetch`, with the client authentication of the registration and
a 5-second limit. A failure is logged with the origin and the status only, and is not shown.

`secureOAuthFetch` limits each OAuth request: the body is at most 1 MiB, and the answer must come in
20 seconds. The outer deadlines stay. A request to the MCP URL itself is MCP traffic, because the
probe uses the same fetch for the transport, so it has no size or time limit. When the host of the
MCP URL resolves only to public addresses, each OAuth host (metadata, authorization server, token,
registration and revocation endpoints) must also resolve only to public addresses, or the request
fails with `error.backend.mcpOAuthPrivateEndpoint` before it connects. A failed lookup also stops
the request. A LAN or localhost MCP URL has no such check. The check does not pin the address, so
DNS can change between the check and the connection; this residual risk is accepted.
Run `bun run test:mcp-oauth` to check the sign-in paths against a local authorization server.

### More than one account of one MCP server

An app on a fixed address that signs in with a browser, such as Notion, can have more than one
account. Each account is one http row on the same address. The row name is the account name, and a
message tags the account with `@<row name>`.

| Part | Rule |
| --- | --- |
| Address | The first account keeps the listing URL and name, so a released client still finds it. Add account adds `#account-<id>` to the URL ([`mcp-accounts.ts`](../../packages/contracts/src/mcp-accounts.ts)). A row from before accounts has no fragment and keeps its sign-in. |
| Sign-in | `McpOAuth` keeps one record for each address with its fragment (`mcpOAuthAccountKey`). Discovery, registration, tokens and revocation use the address without the fragment, so the fragment never leaves the computer. |
| Provider | `McpGateway.endpoint` removes the fragment. The proxy target keeps it, so a token refresh reads the sign-in of that account, and the proxy removes it before each request. The proxy route is a digest of the row id and its URL, so each account has its own route. |
| Own sign-in | A new row on an address that another row signs in with gets its own `#account-<id>`, so it never takes the sign-in of the other row. The MCP server form and the Marketplace install add it to the draft before the first test or sign-in (`withOwnMcpAccount`). `McpGateway.accountConfig` applies the same rule at each save and before the agent tool `save_mcp_server` tests a server, so a plain address from an older client also gets its own account. An edit keeps the account of the row unless the row moves to an address that another row uses. Rows that already share an address keep their shared sign-in. To split them, edit one row and add `#account-<name>` to its address. |
| Catalog | `isPluginAppConfig` gives each row with an account fragment to the catalog app, whatever its name. A row with no fragment needs the catalog name, so it has no Rename. Disconnect removes all accounts of the app. |
| Joined server | The client offers Add account only when the host sends `mcp-accounts-v1`. An older host keys sign-ins by the address without the fragment, so two accounts would share one sign-in. |

Run `bun scripts/mcp-oauth-store-e2e.ts` to check that two accounts keep separate sign-ins, and
`bun run test:mcp-own-sign-in` to check that a new row on a used address gets its own account.

### Members and the MCP servers of a joined server

A host with `mcp-member-access-v1` lets a member, not only an owner or admin, use the routes of
`mcp-servers-v1`, `mcp-sign-in-v1`, `mcp-sign-in-app-v1` and the MCP start of `sign-in-relay-v1`.
The host checks each request in [`mcp-member-access.ts`](../../src/main/team-api/mcp-member-access.ts).

| Part | Rule |
| --- | --- |
| Client | The host lets a member in only when the client also sends the capability. A released client stays admin-only. `serverCanManageMcp` decides what the desktop and web clients offer, and `canManageMcpServers` what the phone offers. |
| Read and add | A member reads the list, tests a server, and adds a server, a stdio command too. On each row where the member's level is below `manage`, the host replaces each `env` and header value that is not empty with `MASKED_MCP_SECRET` (`••••••••`). The keys and names stay. |
| Masked values | A test of a saved row where the member's level is below `manage` uses the stored row on the host, not the sent config, so the test has the real values and a changed command or address cannot get them. When a save or a test of a saved row sends `MASKED_MCP_SECRET` for a key that the row has, the host keeps the stored value. A member below `manage` cannot save the row (403), so a mask never replaces a stored value. |
| Change | A member changes, turns on or off, or removes only a server that the member added. Any other row gets 403 `error.team.mcpServerNotYours`. Owners and admins change every row. |
| Owners | `McpServerOwnersStore` keeps the member ID of each row that a joined server added, in `openbot-mcp-server-owners-v1.json`. A row with no entry, such as one added on the host, counts as an admin's. A damaged file reads as empty. |
| Sign-in | A sign-in belongs to an address with its account fragment (`mcpOAuthAccountKey`), not to a row. A member starts, cancels or signs out a sign-in, or changes a sign-in app, only when each row with that sign-in is the member's. A new member row on the address of another person gets its own account, so the member signs it in. Each server keeps one sign-in, which every agent of the host uses. |
| Providers | Provider sign-ins, account starts and agent links on the relay stay with owners and admins. |

Run `bun run test:mcp-member-access` to check these rules on a real host.

### Who gets each MCP server

A host with `mcp-access-v1` keeps one entry for each MCP server in
[`mcp-access-store.ts`](../../src/main/mcp-access-store.ts), a preference file with no migration.

| Part | Rule |
| --- | --- |
| Agents | `agents: null` gives the server to each agent, also to a new one. A list gives it only to those agents. `AgentService` applies the list when it gives the enabled servers to a provider session. |
| New member server | When a member adds a server through the Team API, the host first saves it off, then writes an entry with `agents` set to the agents where that member has `manage` at that time (`McpAccessStore.limitNewServer`), then turns it on when the member asked for that. So the server never starts in an agent that the member cannot manage, and a later agent does not get it. An owner or admin can widen the list. A server that an owner or admin adds keeps `agents: null`. |
| Earlier member server | One time, at the first start on this version, the host limits each server that a member added before the rule above (`TeamApiServer.limitEarlierMemberMcpServers`, `McpAccessStore.limitMemberServers`). It reads the person who added the server from `openbot-mcp-server-owners-v1.json`. When that person is still a member (not an owner or admin) and the entry is missing or has `agents: null`, it sets `agents` to the agents where that member has `manage` now and keeps the other fields of the entry. It skips a server of a removed member, an entry that has a list, and all servers while the roles file is closed. It never deletes a server, an owner record or an entry, and never widens an entry. It runs after the agent roster loads and before the providers start. It then writes `memberServersLimited: true` to `openbot-mcp-access-v1.json`, so a later admin choice of `agents: null` stays. When it fails, the host logs a warning, starts as usual and tries again at the next start. |
| Members | `everyone` and each role have a level: `none` hides the server and refuses it, `use` gives the rights on a server of another person, `manage` gives the rights of the person who added it. A member gets the highest level. An owner, an admin and the person who added the server always manage. |
| `none` | The host leaves the server out of the list and out of the sign-in states, and it refuses a change, a test, a sign-in and a sign-in status for the server. The host also refuses the member each saved row (new or moved), test, sign-in status and sign-in state on that address, with any account fragment, the member's own rows included. |
| Routes | `POST /v1/mcp-access` reads and `POST /v1/mcp-access/set` replaces one entry ([`route-mcp-access.ts`](../../src/main/team-api/route-mcp-access.ts)). Only an owner or admin reads the entries and sets them; a member reads `mine` and cannot change the agents of a server, also of a server that the member added. |
| Revision | The snapshot has a `revision`, and a replace names the one that the client read. Each replace adds 1. When another admin saved first, the host answers 409 `error.team.mcpAccessStale` and changes nothing; the client reads again. |
| Sessions | A replace that changes the agents of a server gives each agent a new provider session. A replace of the levels only does not. |
| Client | The Marketplace page of a connected app or custom server shows the Agents and Roles sections when `serverCanAdminister(server, "mcp-access-v1")` is true. |
| Damaged file | Each server is closed to agents and members until an owner or admin saves its access. |
| Not covered | Access for each tool. The built-in entries (Computer Use, the GitHub connector) have no MCP row, so each agent gets them, also after a damaged file. The MCP management tools of an agent do not apply the agent list, and a server that an agent adds for a member keeps `agents: null`. |

Run `bun run test:mcp-member-access` to check the routes and the levels through the Team API.

### How many MCP servers a host keeps

A computer keeps up to 100 MCP servers (`INPUT_LIMITS.mcpServers`). Disabled rows count too. The
released codecs of `mcp-servers-v1` and `mcp-sign-in-v1` read at most 32 rows in one list, and they
are frozen. The protocol 9 capability `mcp-many-servers-v1`
([`mcp-many-servers-v1.ts`](../../packages/contracts/src/team-protocol/mcp-many-servers-v1.ts)) lets a
list hold 100 rows when both peers send it. The rows and the requests keep their frozen shapes.

| Peer | Rule |
| --- | --- |
| Client with the capability | Reads lists of up to 100 rows. |
| Client without it | Works while the host has 32 rows or fewer. When a route would answer with more, or a save would add the 33rd row, the host refuses it with 409 `error.team.mcpServerListNeedsUpdate` before it changes anything (`requireMcpListFits` in [`route-mcp.ts`](../../src/main/team-api/route-mcp.ts)). |
| Transfer file | An export can hold up to 100 rows. An app before this change refuses the Settings section of a file with more than 32. |

### How an agent reaches a signed-in MCP server

An agent never gets an OAuth token. `McpGateway.endpoint` gives a provider a route of
`McpOAuthProxy` ([`mcp-oauth-proxy.ts`](../../src/backend/mcp-oauth-proxy.ts)) for each http row
that has a sign-in on this computer, or a sign-in that the server ended, and no `Authorization`
header that the user typed. The GitHub row keeps its own proxy. Other rows, stdio rows and the Test
probe are not changed.

| Part | Rule |
| --- | --- |
| Address | `http://127.0.0.1:<port>/mcp/<route>/<agent>`. The route is a digest of the row id and its URL, so a changed URL is a new route. The agent segment is a digest of the agent id (`mcpOAuthProxyAgentKey`). `/mcp/<route>` with no agent segment stays valid: Codex sessions from before the segment hold it. |
| Bearer | An HMAC of the route and the agent segment with the proxy secret. A bearer opens one route for one agent only. It is compared with `timingSafeEqual` and registered for redaction. |
| Identity | The `clientInfo` of each `initialize` becomes `{ name: "openbot", title: "<agent name> (OpenBot)", version, websiteUrl }`; the name is read at each `initialize`, so a rename shows in the next session. With no known agent the title is `OpenBot`. `User-Agent` is `OpenBot/<version>` unless the row sets one. A body that is not JSON, is a batch, or is larger than 64 KiB goes through unchanged. |
| Approval forms | For an agent whose provider is OpenCode, the proxy removes `elicitation` from the `capabilities` of `initialize` and from the `io.modelcontextprotocol/clientCapabilities` of each request's `_meta`, also in a batch. OpenCode up to 2.5.1 and its dev builds of 2026-12-14 offer forms but keep a server's form away from OpenBot (the form gets the session `"global"`), so a call that needs approval (Google Calendar `delete_event`) waited until the turn stopped (#30817, anomalyco/opencode#66682). Without the offer the server refuses at once. A refusal for approval in the answer to a tool call (a JSON-RPC error whose `data.requiredCapabilities` has `elicitation`, or an error result with Google's "requires user confirmation" or `CONFIRMATION_REQUIRED` text) becomes `error.backend.mcpApprovalUnavailable`, in a JSON or an event-stream answer. The provider and the OpenCode version are read at each request. |
| Approval forms: end of the filter | `OPENCODE_SENDS_MCP_FORMS_SINCE` in `src/backend/mcp-approval-filter.ts` is `null`: no tested OpenCode release sends these forms, so the filter applies to every version. When a release does, run `OPENCODE_CLI=<that binary> OPENCODE_REQUIRE_FORMS=1 bun run test:opencode-mcp-approval`; it checks that the approval request reaches OpenBot and that approve, decline and Stop end the call. When it passes, set the constant to that version. Then the filter applies only to an older version, and to a version that OpenBot cannot read (unknown, not `x.y.z`, or a dev build, which reads as `0.0.0`). |
| Refused with 403 | A `Host` that is not `127.0.0.1:<port>` or `localhost:<port>`, an unknown path, a wrong bearer. |
| Upstream | The row's URL and its headers, with the current token. The provider's `Authorization` and cookies are not sent. Only same-origin 307 and 308 redirects are followed, at most 3. |
| Server answers 401 | One `McpOAuth.refreshAccessToken`, then one retry with the new token. |
| No sign-in | Each request gets JSON-RPC error `-32001`, notifications get 202, GET and DELETE get 405. The proxy never answers 401, so the provider does not start its own sign-in. |
| Server not reached | 502 with JSON-RPC error `-32603`. |

Each request reads its target from the enabled rows and the stored sign-in. Removing, turning off,
editing or signing out of a row refuses its route at once; there is no list of routes to keep
current. A proxy that cannot start drops the row from the hand-off with
`error.backend.mcpOAuthProxyUnavailable`. The raw token is never the fallback.

The port and the secret are kept encrypted in `openbot-mcp-oauth-proxy-v1.json`. Codex keeps the
MCP configuration of a resumed thread, so the same address must work after a restart. When the
saved port is in use, the proxy takes a new port and a new secret, so the old bearers stop working.
The Codex tool manifest records the proxy address and the proxied rows; a change replaces the Codex
session at its next turn. A computer with no proxied row keeps its manifest.

Run `bun run test:mcp-oauth` to check these paths against a local authorization server and a local
MCP server.

## Remote sign-in: the callback relay

The user is connected to a joined server, for example a cloud server. The host starts the sign-in,
but the sign-in page opens in the browser of the user's own computer. The user's browser keeps their
passwords, passkeys and sessions. After the user signs in, the page sends the browser back to a
loopback address. The user's OpenBot takes that callback and sends it to the host. The host finishes
the sign-in and keeps the grant.

The optional Team API capability `sign-in-relay-v1` carries the relay. The frozen contract is
[`sign-in-relay-v1.ts`](../../packages/contracts/src/team-protocol/sign-in-relay-v1.ts). It has
three start routes, and `provider-account-relay-v1` and `-v2` add one more each. They share `status`, `complete` and `cancel`:

| Start route | What it signs in | How the host delivers the callback |
| --- | --- | --- |
| `mcp/start` | A URL MCP server, from the Marketplace | It gives the code to `McpOAuth` (owned flow). |
| `provider/start` | The CLI of a provider in `SIGN_IN_RELAY_PROVIDERS`: Codex, Claude, Gemini (`antigravity`) and Muse | It replays the query to the CLI's own loopback listener on the host. A Muse device page has no callback: the client only opens it. |
| `provider/v2/start` | The CLI of a provider in `PROVIDER_SIGN_IN_RELAY_V2_PROVIDERS`: Devin. The separate capability `provider-sign-in-relay-v2` adds this route ([`provider-sign-in-relay-v2.ts`](../../packages/contracts/src/team-protocol/provider-sign-in-relay-v2.ts)). Only a Linux host advertises it, with v1: on macOS the CLI runs `/usr/bin/open` by its absolute path, and on Windows OpenBot has no `open` command that the CLI uses, so OpenBot cannot take the page there. `provider-sign-in-relays.ts` gives a client the route that takes a provider | As for `provider/start`. |
| `link/start` | A sign-in page that an agent of the host printed in its conversation | It replays the query to the loopback address of that page. |
| `provider-account/start` | An account after the first of Codex or Claude (`PROVIDER_ACCOUNT_RELAY_PROVIDERS`), new or signed out. The separate capability `provider-account-relay-v1` adds this route ([`provider-account-relay-v1.ts`](../../packages/contracts/src/team-protocol/provider-account-relay-v1.ts)) | It replays the query to the loopback listener of the account's CLI on the host, as for `provider/start`. |
| `provider-account/v2/start` | An account after the first of Codex, Claude or Gemini (`PROVIDER_ACCOUNT_RELAY_V2_PROVIDERS`), new or signed out. The separate capability `provider-account-relay-v2` adds this route ([`provider-account-relay-v2.ts`](../../packages/contracts/src/team-protocol/provider-account-relay-v2.ts)). A host advertises it with v1, and a client uses the newest one that the host advertises | As for `provider-account/start`. |
| `mcp/start-return` | As `mcp/start`, with `client` `web` or `app`. The separate capability `sign-in-relay-return-v1` adds this route ([`sign-in-relay-return-v1.ts`](../../packages/contracts/src/team-protocol/sign-in-relay-return-v1.ts)). The web client and the phone app send it. The host registers the hosted return address `https://openbot.run/mcp-sign-in/web` or `/mcp-sign-in/app` ([`mcp-sign-in-return.ts`](../../packages/contracts/src/mcp-sign-in-return.ts)) first, with the same fallback as the deep link: a server that refuses it at registration gets the loopback addresses, and the client shows the paste field. The host takes the site from its account service address (`api.openbot.run` gives `https://openbot.run`). A development stack uses its local API for the web page and the Mobile Connect API address (`OPENBOT_MOBILE_AUTH_API_URL`, a private network address) for the app address, so a real phone can reach it. The development LAN guard (`apps/auth-api/dev-network-access.ts`) lets a phone reach `/mcp-sign-in/app` only. The MCP sign-in waits 10 minutes, as long as a relay flow | The web page gives `{state, query}` to the web client tab of the same browser on the `openbot:mcp-sign-in` `BroadcastChannel`; with no tab, it shows the address to copy. The app address answers 303 to `openbot://mcp-sign-in?<query>`, which the phone's auth session takes. The client sends the query with `complete`; the host gives the code to `McpOAuth`. |
| `mcp/start-deep-link` | As `mcp/start`. The separate capability `sign-in-relay-deep-link-v1` adds this route ([`sign-in-relay-deep-link-v1.ts`](../../packages/contracts/src/team-protocol/sign-in-relay-deep-link-v1.ts)). A desktop client sends it only while its operating system opens `openbot://` in OpenBot. After two sign-ins of the same address got no grant back on `127.0.0.1` and on `localhost`, the host registers `openbot://mcp-auth`: TradingView's firewall blocks a page that returns to a loopback name (#9209) | The client takes the callback from `openbot://mcp-auth` by `state` and sends it with `complete`; the host gives the code to `McpOAuth`. |

### Sequence

```text
User's computer (client)                        Host (joined server)
------------------------                        --------------------
POST mcp/start {config}  ---------------------> McpHostSignIns.startRelay: start the sign-in,
                                                open no tab, keep the page address
                         <--------------------- {flowId, expiresAt}
POST status {flowId}     ---------------------> SignInRelayHost.status
                         <--------------------- {authorizeUrl, callback {port, path, state}, result}
Read port, path and state from authorizeUrl
(refuse a page with no state)
Listen on that port (or use the own
MCP listener on 28417 /mcp-auth, by state)
Show the page's host name; the user clicks
"Open sign-in page" (https only)
        ... the user signs in ...
Browser -> http://127.0.0.1:<port><path>?code&state
POST complete {flowId, query} ----------------> check state, give code to McpOAuth
                         <--------------------- {result: null} -> read status until result
```

### Parts

| Part | File |
| --- | --- |
| Frozen wire contract | [`packages/contracts/src/team-protocol/sign-in-relay-v1.ts`](../../packages/contracts/src/team-protocol/sign-in-relay-v1.ts) |
| Host flows (single use, expiry, member, state) | [`src/main/sign-in-relay-host.ts`](../../src/main/sign-in-relay-host.ts) |
| Host route (`requireAdmin` on every route) | [`src/main/team-api/route-sign-in-relay.ts`](../../src/main/team-api/route-sign-in-relay.ts) |
| Host sign-in with no tab (`"relay"` mode) | [`src/main/host-sign-in-pages.ts`](../../src/main/host-sign-in-pages.ts), [`src/main/mcp-host-sign-ins.ts`](../../src/main/mcp-host-sign-ins.ts) |
| Client flow (listen, open, complete, paste) | [`src/main/sign-in-relay-client.ts`](../../src/main/sign-in-relay-client.ts) |
| Loopback listener checks (Host, method, path) | [`src/main/loopback-callback-server.ts`](../../src/main/loopback-callback-server.ts) |
| Desktop IPC (`servers:mcp:sign-in-relay`, `servers:mcp:open-sign-in-relay`, `servers:mcp:complete-sign-in-relay`) | [`src/main/ipc/mcp-server-handlers.ts`](../../src/main/ipc/mcp-server-handlers.ts) |
| Hosted return pages (`/mcp-sign-in/web`, `/mcp-sign-in/app`) | [`apps/auth-api/src/routes/mcp-sign-in/`](../../apps/auth-api/src/routes/mcp-sign-in/) |
| Address pasted in a chat (`test_mcp_server` `signInAddress`) | `McpOAuth.finishSignInAddress` in [`src/backend/mcp-oauth-provider.ts`](../../src/backend/mcp-oauth-provider.ts) |
| Paste dialog | `McpSignInRelayDialog` in [`packages/ui/src/features/settings/McpSignInPage.tsx`](../../packages/ui/src/features/settings/McpSignInPage.tsx) |
| Browser client (paste only) | [`src/renderer/src/features/web-client/web-server-settings.ts`](../../src/renderer/src/features/web-client/web-server-settings.ts) |
| Marketplace | [`src/renderer/src/features/settings/marketplace-controller.ts`](../../src/renderer/src/features/settings/marketplace-controller.ts), [`web-marketplace.ts`](../../src/renderer/src/features/web-client/web-marketplace.ts) |
| Provider page capture on the host (`BROWSER` command, ACP link) | [`src/backend/agent/browser-capture.ts`](../../src/backend/agent/browser-capture.ts), [`src/main/provider-host-sign-ins.ts`](../../src/main/provider-host-sign-ins.ts) |
| Provider Connect on a joined server | [`src/main/ipc/provider-admin-handlers.ts`](../../src/main/ipc/provider-admin-handlers.ts), [`web-provider-relay.ts`](../../src/renderer/src/features/web-client/web-provider-relay.ts) |
| Agent links (`agent:open-message-link`, `agent:paste-message-link`, `agent:cancel-message-link`) | [`src/main/message-link-relay.ts`](../../src/main/message-link-relay.ts), [`web-message-link-relay.ts`](../../src/renderer/src/features/web-client/web-message-link-relay.ts) |

### How the client takes the callback

The client tries these, in this order:

1. **Its own MCP listener.** The callback names port 28417 and path `/mcp-auth`, and the client's
   own MCP grant listener has that port. The listener gives a `state` that no local sign-in started
   to `SignInRelayClient.deliver`. The `openbot://mcp-auth` link does the same.
2. **The exact port.** The client binds `127.0.0.1:<port>` for the time of the sign-in with
   `listenLoopbackExact`. It never takes another port, because the page sends the browser to the
   host's port.
3. **A pasted address.** The port is busy, the callback is not a loopback address, the hosted
   return page found no tab, or the client is the browser client or the phone app on a host with no
   `sign-in-relay-return-v1`. The dialog asks the user to paste the address that the browser shows at the
   end. The client takes only the query and sends it with `complete`.

A page with no callback, such as the Muse device page, has nothing to take. The client opens it and
reads `status` until the CLI on the host ends the sign-in.

A host without `sign-in-relay-v1` falls back to the live view of `mcp-sign-in-v1`: the host opens
the page in its own private tab, and the user signs in through the live view. A host with neither
capability answers that the sign-in must be done on the host.

### Rules

- Only an owner or admin can use a relay route. `requireAdmin` runs on every route. With
  `mcp-member-access-v1`, a member also uses `mcp/start`, `status`, `complete` and `cancel`, under
  the rules of [Members and the MCP servers of a joined server](#members-and-the-mcp-servers-of-a-joined-server).
- `flowId` is 128 random bits. A flow completes once, only for the member who started it, and
  ends after `SIGN_IN_RELAY_TTL_MS` (10 minutes). An unknown flow, an expired flow and the flow of
  another member get the same `404`.
- The client sends only the query of the callback. The host checks `state` against the page address
  that its own sign-in made. A client can never choose a host port, host name or path.
- The host names a callback only for `http:` on `127.0.0.1`, `localhost` or `[::1]`, with a port.
- The host chooses the page. The client therefore:
  - opens only an `https:` page. The desktop app opens it as soon as the sign-in waits, and the
    dialog shows the page's host name, with "Open sign-in page" to open it again. The browser client
    opens it only on that click, because a browser blocks a page that no click opened;
  - reads the callback port and path from the page's `redirect_uri`, not from the host's `callback`;
  - refuses a page with no `state`, so its listener hands on only the callback of this sign-in.
- The client listener refuses a request whose `Host` header is not a loopback name, a method that
  is not GET or HEAD, and any other path. Its page is a fixed catalog message.
- The code is a secret. The host calls `registerSecretValue` on it before delivery. No log line,
  analytics event or diagnostic export contains the code, the `state` or the query.
- The code travels only on the encrypted Team channel. The account Worker never sees it.
- Replay delivery sends one GET to the loopback address of the host's own page. It follows no
  redirect, keeps only the status code and drops the body.
- `link/start` accepts only an https page with a `state` and a loopback `redirect_uri`
  (`relayableSignInLink`), and only when an agent message of `agentId` from the last hour holds that
  exact address as a whole link (`agentPrintedLink`). Any other link gets `404`, so a client cannot
  make the host send a query to a port of its choice. The replay sends only what a click on that
  link on the host would send.
- An agent link opens at once, because the user clicked it. The desktop app opens it only when the
  page that the host names is the link that the user clicked; any other page ends the sign-in
  unopened. The browser client opens the link on the click, as before, because a browser blocks a
  page that no click opened; it accepts a pasted address only when the host names that same page.
- When the desktop app cannot bind the port, and always in the browser client, `openMessageLink`
  returns the page, and the conversation shows `McpSignInRelayDialog` with the paste field.
  `pasteMessageLink` ends when the sign-in ends; `cancelMessageLink` cancels it on the host.

### Security checklist for a new relay kind

- [ ] The host builds the full callback address from its own record. The client sends only a query.
- [ ] The host checks `state` before it delivers. The client refuses a page with no `state`.
- [ ] The client opens only an `https:` page, and the dialog shows its host name.
- [ ] One flow completes once, for one member, before its deadline.
- [ ] The code is registered with `registerSecretValue` and never logged.
- [ ] The route uses `requireAdmin`, and its codec is in an optional capability (not in bootstrap).
- [ ] Single use, the other member, expiry and a state mismatch are checked. See
      [Test a sign-in through a joined server](#test-a-sign-in-through-a-joined-server).

## Add a provider

A provider is a coding agent CLI, such as Codex, Claude or Gemini. Read [Providers](providers.md)
first. The descriptor row and the driver are the start; the type checker then names most of the
other places.

1. **Descriptor.** Add the id to `AGENT_PROVIDERS` and a row to `AGENT_PROVIDER_DESCRIPTOR_TABLE` in
   [`packages/contracts/src/agent-providers.ts`](../../packages/contracts/src/agent-providers.ts):
   `displayName`, `cliName`, `authKind`, `signInMessage`, `localCodeSignIn`, `skillFolders` and the
   other fields. The table uses `satisfies Record<AgentProviderId, ...>`, so a missing row does not
   compile. Do not add to `AGENT_IDS_RESERVED_AT_RELEASE`: it is frozen.
2. **Driver.** Add a row to `BUILT_IN_PROVIDER_DRIVERS` in
   [`src/backend/provider-drivers.ts`](../../src/backend/provider-drivers.ts). Choose the sign-in:
   - `signIn`: `browser`, `cli-command`, `external`, `terminal`, `muse-device` or `acp-authenticate`.
   - `codeSignIn` (optional): `codex-device`, `muse-device`, or `cli` with flow `device`, `paste`
     or `link`. A code sign-in is what lets a joined server sign in today.
   The dispatch is `#signIn` and `#startProviderCode` in
   [`provider-runtime.ts`](../../src/backend/agent/provider-runtime.ts). Reuse the helpers:
   [`acp-sign-in.ts`](../../src/backend/acp-sign-in.ts),
   [`cli-code-login.ts`](../../src/backend/agent/cli-code-login.ts),
   [`codex-login.ts`](../../src/backend/agent/codex-login.ts) and
   [`provider-terminal-login.ts`](../../src/backend/provider-terminal-login.ts).
3. **Backend.** `resolve<X>Cli` in `src/backend/cli.ts`, the state paths in
   `src/backend/process-confinement.ts`, `providerLabel` in `src/backend/agent/thread-items.ts` and
   `src/backend/agent/provider-diagnostics.ts`.
4. **Managed runtime** (when OpenBot installs the CLI): `native-runtime.lock.json`,
   `scripts/agent-runtime-lock.ts`, and `src/main/provider-runtime-descriptors.ts`,
   `provider-runtime-releases.ts` and `provider-runtime-manager.ts`.
5. **Contracts and preload.** The `AgentAuthState` arm in `ipc-agent-status.ts`, then
   `src/preload/agent-decoding.ts`. A managed runtime also needs its line in
   `decodeProviderRuntimeSnapshot` (`ipc-provider-admin.ts`, with `decodeLaterRuntime`) and in
   `src/preload/provider-runtime.ts`.
6. **Renderer.** `SetupProviderPicker.tsx`, `ProviderSettingsSection.tsx`, `app-defaults.ts`, and
   the preview `mock-provider-runtimes.ts`.
7. **Logo.** The `ProviderLogoVariant` union and its SVG in
   [`packages/brand/src/ProviderLogo.tsx`](../../packages/brand/src/ProviderLogo.tsx), and the color
   in `packages/brand/src/tokens.css`.
8. **Team API.** No edit. Team API v8 and `providers-v8` carry any provider id (see "Protocol
   compatibility" in [Providers](providers.md#protocol-compatibility)). The host status row names
   the provider, and the code sign-in, key and runtime routes take its id. The clients (desktop,
   web and iPhone) read the rest from the descriptor: Connect from a `device` `localCodeSignIn`,
   Download from `MANAGED_RUNTIME_PROVIDERS` and `INSTALLER_PROVIDERS`, and the key from
   `KEY_ONLY_PROVIDERS`. A peer below v8 does not see the provider
   ([`provider-visibility.ts`](../../src/main/team-api/provider-visibility.ts)), and a client that
   does not know it shows it disabled with "Update OpenBot to use {name}". Do not edit the frozen
   lists of a released capability. A `paste` or `link` code sign-in, or the sign-in relay, on a
   joined server needs a new capability.
9. **Text and docs.** Error keys in `error/provider.ts` and onboarding text in all languages
   ([docs/i18n.md](../i18n.md)). A section in [Providers](providers.md), and a
   `changelog.d/<branch>.md` file.

**Worked example: Codex browser sign-in.** The driver row uses `signIn: { kind: "browser" }`.
`CodexLoginFlow.startBrowser` in [`codex-login.ts`](../../src/backend/agent/codex-login.ts) asks the
Codex app-server for `account/login/start`, gets `authUrl`, and opens it with `openExternal`. The
Codex CLI takes the loopback callback by itself. For another computer, the row also has
`codeSignIn: { kind: "codex-device" }`: the host starts a device code, and the client shows it.

On a joined server with `sign-in-relay-v1`, Connect uses `provider/start`. The host runs the same
`startBrowser` in `"relay"` mode, so `openPage` keeps `authUrl` and opens no tab. The client opens
the page in its own browser and listens on the port of the page's `redirect_uri` (1455 in current
Codex releases). The host replays the callback query to the Codex listener on that port.

To relay a new provider, add it to `SIGN_IN_RELAY_PROVIDERS` before the capability ships, and give
the host its page:

- A CLI that honors `BROWSER`: run it with `captureBrowser` from
  [`browser-capture.ts`](../../src/backend/agent/browser-capture.ts). Claude does this.
- An ACP agent that prints its link: the `acp-authenticate` capture. Gemini does this.
- A CLI that returns the page address, such as the Codex app-server: give it to `openPage`.

A CLI that opens its own browser and honors no `BROWSER` cannot be relayed. Give it a code sign-in.

## Add an application

An application is an MCP server that the Marketplace installs, with optional skills. The source
is one folder per plugin in [`marketplace/plugin-catalog/`](../../marketplace/plugin-catalog/README.md).

1. Add `marketplace/plugin-catalog/plugins/<slug>/plugin.json`, and add the slug to `order` in
   `catalog.json`. The fields are `slug`, `name`, `tagline`, `description`, `category`,
   `creatorName`, `iconUrl`, `version`, `prompts`, `apps`, `skills` (`[]` for now) and the policy
   URLs. The types are in [`scripts/build-plugin-catalog.ts`](../../scripts/build-plugin-catalog.ts).
2. Each app has a `server`: `http` with a `url`, or `stdio` with a `command` and `args`. Its `auth`
   names how the user connects:
   - `link`: a browser sign-in. OpenBot is the OAuth client (`McpOAuth` in
     [`mcp-oauth-provider.ts`](../../src/backend/mcp-oauth-provider.ts)): discovery, dynamic
     registration or a client metadata document, PKCE and refresh. The tokens stay in encrypted
     storage. No bridge program.
   - `key`: one or two fields that go into a `header` (http) or an `env` value (stdio).
   - `local`: steps that the user does on the computer that runs the server.

   A `stdio` app that drives Apple apps through AppleScript lists them in `macAutomation`
   (`calendar`, `contacts`, `mail`, `notes`, `reminders`, `messages`, `safari`). On a Mac that runs
   the server, the listing page can then ask macOS for each app at install
   ([`mac-automation.ts`](../../src/main/mac-automation.ts)). The mobile copy leaves the field out.
3. Never put a secret in the catalog. The user types it in the connect dialog.
4. Build and check the generated files:
   ```sh
   bun run marketplace:build:plugins
   bun run marketplace:build:plugins -- --check
   ```
   The build writes `src/renderer/src/features/settings/marketplace-plugin-catalog.ts`,
   `apps/auth-api/src/lib/plugin-catalog.generated.ts`,
   `apps/mobile/src/features/marketplace/model/plugin-catalog.generated.ts` and
   `resources/plugin-catalog/`. Do not edit them by hand. The mobile copy states its own types and
   leaves out the vendor icon addresses: the phone loads icons from `/plugins/icon/<slug>?app=<id>`.
5. For an `http` server, run `bun run test:mcp-catalog`
   ([`mcp-catalog-smoke.ts`](../../scripts/mcp-catalog-smoke.ts)). It connects to the live servers
   with no account and writes `.openbot-build/mcp-catalog-smoke/report.json`. It needs the network,
   so it is a manual run and not a CI gate.

The smoke checks an `http` server with no `auth` or with a `link` flow. It skips `stdio` servers and
servers with only `key` or `local` flows: they need the user's key or computer. Add or keep an entry
only when the smoke passes for it:

| `auth` | The server must |
| --- | --- |
| None | Answer `initialize` with no credential. |
| `link` | Refuse `initialize` with a 401 and a `Bearer` challenge, or answer it with no credential and publish the protected-resource metadata at its well-known address (Affinity, Clerk and Outer do this: OpenBot reads that metadata before it signs in). Publish protected-resource metadata that names an authorization server. That server's metadata lists a `registration_endpoint` or sets `client_id_metadata_document_supported`, and lists `S256` in `code_challenge_methods_supported` and the `code` response type. Its endpoints use https and public addresses. |

A `link` server with neither fails: each user would have to register a sign-in app first. Use a `key`
flow for it, or leave it out. The smoke reads metadata only. It never registers a client and never
sends a credential.

A server with no `registration_endpoint` that sets `client_id_metadata_document_supported` gets
OpenBot's client metadata document (CIMD, SEP-991) as the `client_id`:
`https://openbot.run/oauth/mcp-client.json`, which `apps/auth-api` serves
([`mcp-client[.]json.ts`](../../apps/auth-api/src/routes/oauth/mcp-client%5B.%5Djson.ts)). Its
`redirect_uris` holds only `http://127.0.0.1:28417/mcp-auth`: ElevenLabs refuses a document that
also lists a custom scheme such as `openbot://mcp-auth` (#5748). A server that
offers registration keeps it. ElevenLabs accepts only the document. When port 28417 is in use, the
loopback address has another port, and a server that compares ports refuses it.

A server that registers only the clients it approved, and that approved OpenBot's own app, gets a
**built-in client** (`BUILT_IN_MCP_CLIENTS` in
[`mcp-oauth-provider.ts`](../../src/backend/mcp-oauth-provider.ts)), chosen by the MCP server
address and the issuer that discovery finds. Both must match: any server can name an issuer in its
metadata, and the token goes to the server that asked for it. Meta Ads (`https://www.facebook.com/ads`) is one: its registration endpoint answers
"Dynamic registration is not available for this client", and it refuses every `http` redirect,
loopback too. Its client is the OpenBot Meta app 1139966428441871, with no secret. Its redirect is
`https://openbot.run/oauth/mcp-callback`
([`mcp-callback.ts`](../../apps/auth-api/src/routes/oauth/mcp-callback.ts)), which answers 302 to
`http://127.0.0.1:28417/mcp-auth` with the query unchanged. So the grant still arrives at the MCP
listener of the computer where the browser runs, and a joined server uses the
[callback relay](#remote-sign-in-the-callback-relay) as before. The relay always names port 28417:
when another program holds that port, the sign-in cannot finish. A sign-in app that the admin saves
replaces the built-in client, but it keeps the built-in client's redirect: Meta refuses the loopback
address for every app (#13663). The "Sign-in app" section shows that redirect as its callback URL.
The Meta app must list the relay address in "Valid OAuth Redirect URIs", and a user who has no role on the app can sign in only after Meta's
App Review puts the app in Live mode. `bun run test:mcp-sign-in-https-relay` checks the Meta page,
the relay, and that another server that names Meta's issuer does not get the app.

The one exception is Google's MCP servers (Gmail, Drive, Docs, Sheets, Slides, Calendar). OpenBot brings its
own Google sign-in app for them ([`google-mcp-sign-in.ts`](../../src/backend/google-mcp-sign-in.ts)):
`GOOGLE_MCP_SCOPES` names each server URL and its scopes, and the smoke skips the registration check
for these URLs. A Google server with no sign-in app that the user saved gets the OpenBot app. The
client ID is public ([`google-token-broker.ts`](../../src/main/google-token-broker.ts)); the client
secret is only in Signal. So the code exchange and the refresh go to Signal
(`POST /v1/google/oauth/token`, with the host's remote ticket), which adds the secret and returns
Google's answer. The tokens stay on the host, and the MCP traffic goes to Google directly. Before
the Google page opens, the host must have a registered host identity. A desktop that is signed in to
an OpenBot account but was never published gets one then, through `host.register()`, as for
webhooks. A host with no OpenBot account gets the "sign in to your OpenBot account" text and no
Google page; it can still save its own sign-in app. When the registration fails for a cause that a
retry does not fix, the user gets that cause, not "try again later": a host that its owner removed
from the account (`host_removed`), a host of another account (`host_owner_mismatch` or the local
owner check), or a deleted local server. For a removed host on this computer, the Marketplace
dialog shows **Connect again**: it registers the host again as a user action (`events:connect-again`,
`host.refreshRegistration()`, the same path as the webhook "Connect again"), then opens the Google
page. The host is not published. To add a
Google server, add its URL and scopes to `GOOGLE_MCP_SCOPES` and its scopes to the OAuth consent
screen of the OpenBot Google Cloud project. `bun run test:mcp-google-broker` checks the sign-in.

All accounts that use the OpenBot app share the daily quota of that project, and Google bills each
call of the Scaled Tier. So [`google-mcp-usage.ts`](../../src/backend/google-mcp-usage.ts) gives each
account with the OpenBot app a number of units a day for each Google server, counted on the host and
reset at midnight Pacific time, as Google does. Gmail `search_threads` and `list_drafts` count 10,
as at Google; other tools count 1. The sign-in proxy and `McpGateway.callTool` answer a call over
the limit with a plain tool error, and do not send it to Google. They also replace Google's HTTP 429
answer with a plain message and give back the units of that call (also of a call that fails before
Google answers), also for an account with its own sign-in app, which has no OpenBot
limit. `bun run test:mcp-google-usage-limit` checks it.

The limit comes from the account service, so the user cannot change it on the host. When it issues a
host ticket, the account service reads the server plan and puts `googleMcpDailyUnits` in the ticket
when that plan has a limit other than `GOOGLE_MCP_FREE_DAILY_UNITS` (500). The units of each plan
are in `GOOGLE_MCP_PLAN_DAILY_UNITS` (`packages/contracts/src/billing.ts`); all plans have 500 now,
so the account service does not read the plan, and no screen shows the limit. Each token request
of the host sends `usage`: a 32-character SHA-256 prefix of the account key (never the address), the
Pacific day and the units used. Signal keeps the highest count of each host and account for the
day, in memory, and answers with the `OpenBot-Google-Daily-Units` and `OpenBot-Google-Units-Today`
headers. The host takes the limit from the first header and keeps the higher of the two counts, so a
restart of the host gets the count back at its next token request (at the latest when the access
token ends, within an hour). Signal refuses a token request with `429 daily_limit` only when a count
that is already at or over the limit grows, which an unchanged host never sends. So a user at the
limit keeps the sign-in, also when a lower plan limit comes after more use on that day. A Signal that does not know `usage` refuses it as `invalid_request`; the host then sends the
request again without it. A plan change takes effect with the next host ticket (3 minutes) and the
next token request. `bun run test:mcp-google-broker` checks this with a real Signal.

Gmail, Calendar and Drive are the Google servers that Google bills. For them, a host that has
[`google-apps-allowance.ts`](../../src/main/google-apps-allowance.ts) uses a monthly meter in place of
the daily one: `GoogleMcpUsage.useAppsMeter`. The counts use the same rule (a Gmail search counts 10).
Each server gets `GOOGLE_APPS_FREE_CALLS` (5,000) calls each UTC month, then 1 credit for each
`GOOGLE_APPS_CALLS_PER_CREDIT` (50) calls (`packages/contracts/src/google-apps-usage.ts`). The host
keeps the count of each app, the paid credits and the monthly credit limit
(`GOOGLE_APPS_DEFAULT_LIMIT`, 5,000 credits at the start) in
`openbot-google-apps-usage-v1.json`. The file also keeps `defaultLimit`. A file without it was
written when the default was 500 credits (`GOOGLE_APPS_PREVIOUS_DEFAULT_LIMIT`); when its limit is
500, the host reads it as 5,000. When a call does not fit, the host buys a block of credits at
`/v1/google-apps/credits` of the account service, as the host, with the month, a random request ID
and the block size (`credits`, 1 to `GOOGLE_APPS_BULK_CREDITS`, with 1 as the default).
The account service charges the server if it can pay for the full block. Otherwise it can use
paid personal credits if the original owner has only one active membership and is the only active
member. A server that changed owners cannot use paid personal credits. For the usage estimate,
each balance pays for whole blocks. Two partial credits cannot pay for one block.
Both use model `google-apps` and job ID `google-apps:<serverId>:<month>:<requestId>`. The receipt
includes blocks from both sources. The service returns the credits paid this month and the receipt,
an ES256 JWT of the remote ticket key with the claims `hid`, `month` and `paid`,
the audience `GOOGLE_APPS_RECEIPT_AUDIENCE` and an expiry of 62 days. When the signer fails, the
receipt is `null` and the answer stays valid. The host keeps the paid credits that its receipt covers
(`receiptPaid`). When the paid credits are more, it reads them again before a count, at most once
each minute, so a receipt that the signer missed does not stop the month. The first buy of each month reads that number first, so
a reinstalled host does not pay again for the same calls. An instance transfer moves the limit and
only the calls of the month that are not paid (`googleAppsUsage` in the server preferences), spread
over the apps; the target keeps the higher count of each app, so a second import does not add them
again. Paid credits and the receipt do not move: they belong to the source host.
The first block of each month is 1 credit, so a server that just passes the free calls pays 1 credit.
The next blocks are `GOOGLE_APPS_BULK_CREDITS` (5) credits, or fewer when the limit is nearer. This
makes one account service request and one `credit_holds` row for each 250 calls in place of each 50.
The calls of a block that are not used at the end of the month are lost (at most 4 credits). When
the server has fewer credits than the block, the host buys 1 credit. It does not buy over the limit.
When the server has not enough credits, it waits 30 seconds before it asks again. A refused call gets a plain
tool error and does not go to Google. An owner or admin reads the counts and sets the limit through
`google-apps-usage-v1` (`/v1/admin/host/google-apps-usage`). With each Google token request for
Gmail, Calendar or Drive, the host also sends `apps`: the month, its call count and its last receipt.
Signal verifies the receipt with the account service JWKS, the ticket host ID and the month; a
receipt that is not valid counts as 0 paid credits. When the count is more than 5,000 + 50 × paid
credits, Signal answers 429 `monthly_limit`, and the host shows
`error.backend.googleAppsMonthlyLimit`. This stops a changed usage file or transfer file, but not a
changed host that sends a false count. A Signal that does not know `apps` refuses it as
`invalid_request`; the host then sends the request again without `usage` and `apps`. A host without this meter keeps the daily limit for these servers. Docs, Sheets and Slides
keep the daily limit. `bun run test:team-api-routes` and `bun run test:mcp-google-usage-limit` check
it. The host charges and stops calls now. Google starts to bill the Scaled Tier in the month
`GOOGLE_APPS_TIER_CHANGE_MONTH` (`2027-04`), so the free calls and the prices can change then.
Before that month (`googleAppsTierChanged`), Server Settings > Google apps shows a notice about it on
desktop, web and mobile, and Signal answers neither `monthly_limit` nor `daily_limit`: hosts on
v0.88.0 do not buy credits before that month, so Signal must not stop them.

When the meter refuses an agent's call with `limit` or `credits`, the host also posts one system
message in the agent's main chat for each turn (`OpenBotToolRouter.postGoogleAppsStop`). Its
`itemType` is `google-apps-stop:<stop>:<app>` (`packages/contracts/src/google-apps-stop-events.ts`)
and its text is the refusal message, so a client that does not know the item type shows the text.
The item type does not count as unread and search skips it. The desktop and the web client show
the newest one as a card (`GoogleAppsStopChatCard.tsx`) until the user sends a message, the month
ends, or the user closes it (a per-viewer list in `localStorage`). An owner or admin gets Buy for
`credits` and Raise limit (Server Settings > Google apps) for `limit`; a member gets the text only.
When the balance or the usage store shows that the stop no longer applies, the card says thank you
and Try again sends a message to the agent. The mobile app hides the system message; the agent's
reply carries the refusal there.

Two OpenBot tools use the Gmail REST API (`gmail.googleapis.com`) with the token of the Gmail MCP
sign-in, on the host, so they also work on a joined server: `send_gmail_draft`
([`gmail-drafts.ts`](../../src/backend/gmail-drafts.ts)) and `save_gmail_attachments`
([`gmail-attachments.ts`](../../src/backend/gmail-attachments.ts)). Before it reads a token for an
attachment, the host checks that the agent has access to that Gmail account. The tool reads a
thread or, if no thread has the ID, a message. It saves up to 10 files and 50 MB in `email-files/`
in the agent's workspace. Each call also limits separate attachment downloads to 10 requests and
50 MB. Repeated files count toward the download limits. Files with the same name and content are
saved once per call. The MCP meter excludes these REST calls. Both tools refuse requests
from external chats. `bun run test:gmail-attachments` checks the download.

A server that does not register OpenBot by itself needs a **sign-in app**: an OAuth app that the
admin registers with the provider. The user enters its client ID in the "Sign-in app" section of the
MCP server ([`McpSignInAppSection.tsx`](../../src/renderer/src/features/servers/McpSignInAppSection.tsx)).
The callback URL is `http://127.0.0.1:28417/mcp-auth`. On a joined server, the host keeps the app
(`mcp-sign-in-app-v1`).

**Worked example: Linear** (`marketplace/plugin-catalog/plugins/linear/plugin.json`):

```json
"apps": [
  {
    "id": "app-linear-mcp",
    "name": "Linear",
    "description": "Issue search, triage, status updates, and issue creation, over Linear's MCP server with browser sign-in.",
    "iconUrl": "https://linear.app/favicon.ico",
    "server": {
      "name": "linear",
      "transport": "http",
      "url": "https://mcp.linear.app/mcp",
      "auth": [{ "id": "linear-oauth", "kind": "link", "label": "Sign in" }]
    }
  }
],
```

On this computer, Connect opens Linear's page in the browser and the grant comes back on port 28417.
On a joined server with `sign-in-relay-v1`, the Marketplace installs the app on the host, and the
page opens in this computer's browser through the relay.

### T3 Code: an app with an address that the user chooses

T3 Code (pingdotgg/t3code) has one MCP server for each environment, at `<environment address>/mcp`,
with an OAuth sign-in. A catalog listing cannot ask for an address and then sign in (see
`marketplace/plugin-catalog/README.md`, GitLab), so T3 Code is a built-in app of the renderer
(`src/renderer/src/features/settings/t3-code-app.ts`), not a catalog entry. It has the slug
`t3-code`, and its row is the MCP server row named `t3-code`. The listing takes the address of that
row, so the usual plugin matching, sign-in states, agent access and Disconnect work unchanged.

Connect opens a wizard (`packages/ui/src/features/marketplace/T3CodeConnect.tsx`):

1. **Where it runs.** "This computer" is the computer that runs the host. The host reads
   `$T3CODE_HOME/userdata/server-runtime.json` (default `~/.t3`), which a running T3 Code writes,
   and gives its loopback `origin` plus `/mcp` when its `pid` is alive
   (`src/main/t3-code-finder.ts`, IPC `t3-code:find`, Team API `POST /v1/admin/t3-code/find` with
   `t3-code-v1`, admin only). "Another computer" takes a pasted MCP URL. It must be https, or http on
   a loopback address: the MCP OAuth client refuses plain http on a network address.
2. **Sign in.** The normal MCP sign-in dialog, with the wizard's step bar. T3 Code approves OpenBot
   with a T3 Connect account, a browser that it trusts, or a pairing code.
3. **Agents.** Only when the host has `mcp-access-v1` and the user can manage it: the agents that
   get the T3 Code tools, saved as the access of the new row.

A host without `t3-code-v1` still connects T3 Code through the address field. When the row's
address changes, Connect asks to replace the old row, as for other apps.

### Outlook Mail and Outlook Calendar: built-in Microsoft Graph MCP

Outlook Mail (`outlook-mail`, `https://openbot.run/builtin-mcp/outlook-mail/v1`) and Outlook
Calendar (`outlook-calendar`, `https://openbot.run/builtin-mcp/outlook-calendar/v1`) are built-in
apps (`packages/contracts/src/outlook-mcp.ts`) gated on the optional `outlook-mcp-v1` host
capability (`packages/contracts/src/team-protocol/outlook-mcp-v1.ts`). Desktop, the web client and
mobile show them when the target host is local or advertises `outlook-mcp-v1`, so older hosts keep
working without broken listings.

The host handles both MCP endpoints in process (`src/backend/microsoft-graph-mcp.ts`), routed from
`McpOAuthProxy` and `mcp-probe.ts`, and calls Microsoft Graph (`https://graph.microsoft.com/v1.0`)
directly with the signed-in user's token. No third-party bridge process is started and no mail or
calendar traffic goes through OpenBot servers.

Sign-in uses Microsoft Entra ID (`https://login.microsoftonline.com/common/v2.0`) through `McpOAuth`
(`src/backend/microsoft-mcp-sign-in.ts`), so one flow supports both personal Outlook.com accounts
and work or school Microsoft 365 accounts without requiring a Copilot license:

- `McpOAuth` serves synthetic protected-resource metadata for the two built-in URLs, matches Entra
  `{tenantid}`, `common`, `organizations`, and `consumers` issuers, and omits the RFC 8707
  `resource` parameter on Entra v2 requests (Entra v2 rejects `resource` alongside v2 scopes).
- OpenBot ships its own public Entra Client ID (`178534fd-cf75-4eec-9579-fdfe51ae459a`, redirect
  `http://127.0.0.1:28417/mcp-auth`, with `OPENBOT_MICROSOFT_CLIENT_ID` as an env override) for
  one-click sign-in. In a locked-down tenant, an owner or admin can still save their own Entra
  Client ID in the server's "Sign-in app" section, and OpenBot supplies the required Microsoft
  Graph scopes automatically.
- Joined servers use the existing `mcp-sign-in-v1`, `mcp-sign-in-app-v1`, `mcp-access-v1`,
  `sign-in-relay-v1` and hosted return routes without new Team API endpoints.
- Outlook Mail exposes no direct send tool: agents write or edit drafts and call
  `openbot.send_outlook_draft` (`src/backend/outlook-drafts.ts`), which displays the Send
  confirmation card and sends the draft through Microsoft Graph only after owner or admin approval
  and only when the draft's `changeKey` has not changed.

## Add a connector

A connector links OpenBot to an outside account for all agents. Each one has a main-process
service, an IPC contract, a renderer controller and a panel. Marketplace › Apps, the chat
suggestion card and the browser client read one list, so a connector shows the same
state on each of them.

| Connector | Service | Sign-in | Contract |
| --- | --- | --- | --- |
| GitHub | [`github-connector-service.ts`](../../src/main/github-connector-service.ts), `github-device-flow.ts` | Device flow of a GitHub App with only the public client ID | `ipc-github-connector.ts`; joined server: `connectors-v1` GitHub routes |
| Slack | `src/backend/messaging/slack/` | Hosted OAuth in the account Worker, which ends in `openbot://slack-workspace` with a sealed grant | `slack-workspace-grant.ts`, `ipc-messaging.ts` |
| Discord | `src/backend/messaging/discord/` | The same, with `openbot://discord-guild` | `discord-guild-grant.ts`, `ipc-messaging.ts` |
| Telegram | `src/backend/messaging/telegram/` | A one-use link code in a `t.me` link. No OAuth | `telegram-app.ts`, `ipc-messaging.ts` |
| 1Password | [`onepassword-connector-service.ts`](../../src/main/onepassword-connector-service.ts) | The user's `op` session creates a read-only service account, or the user pastes a token | `ipc-onepassword-connector.ts`; joined server: `onepassword-connector-v1` (token only) |
| Bitwarden | [`bitwarden-connector-service.ts`](../../src/main/bitwarden-connector-service.ts) | A `bw` session key, kept in memory only; a joined server signs in with an API key and the master password | `ipc-bitwarden-connector.ts`; joined server: `bitwarden-connector-v1` |
| Proton Pass | [`proton-pass-driver.ts`](../../src/main/password-managers/proton-pass-driver.ts) | A web sign-in in a temporary `pass-cli` session makes an agent access key, or the user pastes one | `ipc-password-managers.ts`; joined server: `password-managers-v1` |

To add a connector:

1. Add the IPC contract in `packages/contracts/src/ipc-<name>-connector.ts`, the handlers in
   `src/main/ipc/<name>-connector-handlers.ts` (read [src/main/ipc/AGENTS.md](../../src/main/ipc/AGENTS.md)),
   the preload decoders and the preview mock.
2. Add the service in `src/main/<name>-connector-service.ts`. Keep its secret in encrypted storage,
   and call `registerSecretValue` on every token before the first log line.
3. Prefer a device code: it works on any computer and through any joined server. A deep link
   (`openbot://...`) reaches only the computer that opened the page. Add its kind to
   [`deep-link-router.ts`](../../src/main/deep-link-router.ts), and keep a grant out of the renderer.
4. Add the id to `CONNECTOR_IDS` and its entry to `CONNECTORS` in
   [`connectors.ts`](../../packages/ui/src/features/connectors/connectors.ts). `server` is the capability that
   lets a joined server run it, or `null` when only the user's own computer can, as for a vault app.
   [`connector-access.ts`](../../src/renderer/src/features/connectors/connector-access.ts) reads it;
   no surface has its own gate.
5. Add its name, tagline, Marketplace category and mark to `CONNECTOR_LISTINGS` in
   [`connector-catalog.tsx`](../../packages/ui/src/features/connectors/connector-catalog.tsx), its
   panel to `ConnectorDetail` and `ConnectorDetailPanel`, and its row state to `connectorSummary`.
6. Add a controller (`ConnectorController` in
   [`connector-controller.ts`](../../src/renderer/src/features/connectors/connector-controller.ts)),
   with `createConnectorActions` for its actions, and create it in `createConnectorSet` in
   [`connector-registry.ts`](../../src/renderer/src/features/connectors/connector-registry.ts).
   `connect` is the one-click Connect of a Marketplace card; leave it out when the panel must ask
   for input first. `watch` follows a state that changes with no event from main. The type checker
   names each place that still misses the new id.
7. Add the text keys in all languages and a `changelog.d/<branch>.md` file. Update `PRIVACY.md`
   when the connector sends new data out.

[`connectors-context.tsx`](../../src/renderer/src/features/connectors/connectors-context.tsx) makes
two registries on the desktop: one for the server on screen (Marketplace and chat cards) and one
for the server whose settings are open. The browser client makes one in `WebWorkspace.tsx`. A
registry gives each connector its access: `available` with its controller, `local-only`,
`hidden`, `unsupported` (such as GitHub with no GitHub App), or `loading` before the first read.

On a joined server, the optional capability `connectors-v1`
([`connectors-v1.ts`](../../packages/contracts/src/team-protocol/connectors-v1.ts), host route
[`route-connectors.ts`](../../src/main/team-api/route-connectors.ts)) carries GitHub, Slack, Discord
and Telegram:

- **GitHub**: the host runs the device flow. The client shows `userCode` and opens
  `verificationUri`. The host sees the sign-in by itself.
- **Slack and Discord**: the host answers the install page and a `nonce`, and opens nothing. The
  client opens the page. The install ends in an `openbot://` link on the client, with a grant that is
  sealed to a one-use key of the host. `RelayedMessagingInstalls`
  ([`relayed-messaging-installs.ts`](../../src/main/relayed-messaging-installs.ts)) sends the grant
  with `messagingComplete` only to the server whose install this computer opened, and only once. The
  client cannot open the grant.
- **Telegram**: the client opens the `t.me` link. There is no callback.
- No route carries a token. The overview drops the bot token.

A new connector on a joined server needs new routes in a new capability, because `connectors-v1`
is frozen once it ships.

The optional capability `discord-access-v1`
([`discord-access-v1.ts`](../../packages/contracts/src/team-protocol/discord-access-v1.ts), host route
[`route-discord-access.ts`](../../src/main/team-api/route-discord-access.ts)) reads and sets which
Discord roles can use OpenBot in each Discord server of the host, and lists the server's roles through
Signal (`listRoles`). The host keeps the list in `projection_messaging_allowed_roles`. An empty list
lets everyone. With a list, `MessagingService` ignores a mention from a member who has none of the
roles, before it reacts or posts. Signal passes the author's role IDs with each mention; a mention
from an older Signal has none, so a server with a list ignores it.

The optional capability `whatsapp-connector-v1`
([`whatsapp-connector-v1.ts`](../../packages/contracts/src/team-protocol/whatsapp-connector-v1.ts), host
route [`route-whatsapp-connector.ts`](../../src/main/team-api/route-whatsapp-connector.ts)) carries the
host's WhatsApp numbers. The host runs the WhatsApp session and keeps its keys. A link answers the QR
code text or the pairing code that the host's session got, and the client shows it and reads
`linkState` while it waits. The other routes read the numbers, the allowed contacts and groups, and the
pairing requests, and set them, and add the WhatsApp Orchestrator on the host's default model. The
client uses the same WhatsApp page through `hostWhatsAppPort`
([`whatsapp-connector.ts`](../../src/renderer/src/features/connectors/whatsapp-connector.ts)). No route
carries a stored key; the QR code text holds the one-use secret of its link.

The optional capability `whatsapp-agent-connector-v1`
([`whatsapp-agent-connector-v1.ts`](../../packages/contracts/src/team-protocol/whatsapp-agent-connector-v1.ts),
host route [`route-whatsapp-agent-connector.ts`](../../src/main/team-api/route-whatsapp-agent-connector.ts))
carries the host's WhatsApp agents (platform `whatsapp-agent`, the WhatsApp Agent Platform API). Admin
only. `overview` reads the connections, `connect` takes an API key and the id of the agent that
answers, and `disconnect` deletes the key. The key goes from the client to the host once and never
back. The client gates the default WhatsApp page on this capability (`hostWhatsAppAgentPort`); with a
host that does not have it, the page shows only the linked-device (legacy) flow.

The host uses its current language for status messages, approval buttons and WhatsApp reply
instructions. It keeps agent answers and the commands `stop`, `1` and `2` unchanged. The optional
capability `messaging-status-v1` lets an admin read and set up to seven messages for one connection at
`POST /v1/admin/connectors/status-messages`. The request identifies the platform and workspace.
Omit `texts` to read the settings. Send only the fields that changed. An empty field restores its default. The host stores the
settings by connection ID in `openbot-messaging-status-v1.json`. A custom message does not turn on
a disabled post. Approval details and controls always come from OpenBot.

The optional capability `whatsapp-working-message-v1`
([`whatsapp-working-message-v1.ts`](../../packages/contracts/src/team-protocol/whatsapp-working-message-v1.ts),
host route [`route-whatsapp-working-message.ts`](../../src/main/team-api/route-whatsapp-working-message.ts))
reads and sets, for each WhatsApp number, whether OpenBot posts “Working on it…” while the agent
works. The setting is on by default and is kept with the number's connection values, so it needs no
migration. With the setting off, `MessagingService` posts no “Waiting” and no “Working on it…” line
and edits no progress into one: the reaction shows that OpenBot read the message, and the answer is
the only post. A request that is given to a teammate or stopped, or that ends without an answer,
posts no line and leaves only its reaction. A failed turn still uses the number's failure notice
settings.
A reply of `stop` still stops the request; in a group, the person replies to their own request,
because there is no status post to reply to. The released `whatsapp-connector-v1` overview cannot
carry the value, so a client reads this list and merges it (`withWhatsAppWorkingMessages`). A client
hides the switch while the host does not have the capability. Only protocol 9 peers get it.

The optional capability `whatsapp-status-reactions-v1`
([`whatsapp-status-reactions-v1.ts`](../../packages/contracts/src/team-protocol/whatsapp-status-reactions-v1.ts),
host route [`route-whatsapp-status-reactions.ts`](../../src/main/team-api/route-whatsapp-status-reactions.ts))
reads and sets, for each WhatsApp number, whether OpenBot puts status reactions on a message: 👀 when
it arrives, then ✅, ❌ or 🫡 when the request ends. The setting is on by default and is kept with the
number's connection values, so it needs no migration. `MessagingService` reads it at each reaction,
so with the setting off a WhatsApp message gets no new reaction, and the posts do not change.
OpenBot records each 👀 it sends in the local status file. When the request ends, it removes
only those reactions, even if the setting went off during the request. In a
quiet chat of a personal number, a failed or stopped request then shows nothing to the other person. With both this setting and “Working on it…”
off, only the answer shows that OpenBot read the message. A client reads this list and merges it into
the released overview (`withWhatsAppStatusReactions`), and hides the switch while the host does not
have the capability. Only protocol 9 peers get it.

The optional protocol 10 capability `whatsapp-failure-notices-v1`
([`whatsapp-failure-notices-v1.ts`](../../packages/contracts/src/team-protocol/whatsapp-failure-notices-v1.ts),
host route [`route-whatsapp-failure-notices.ts`](../../src/main/team-api/route-whatsapp-failure-notices.ts))
lets an owner or admin read and change the failure notice settings of each linked number.
Clients merge the settings into the overview with `withWhatsAppSettings` and hide the controls on
older hosts. Each change updates only the fields that the client sends. The host keeps them with
the number's credentials when it links again.

By default, the host uses its current language for failure notices. Groups get a short notice.
The agent's main chat keeps the safe reason. The notice language applies to failures and full
queues on that number. The `failed` and `busy` fields of `messaging-status-v1` replace the
respective notices in all chats that get them. Clear a field to restore its default.
With private group notices on, OpenBot clears its 👀 reaction and sends no ❌ or
failure text to the group. It sends the notice, group name and time to the linked number's own
chat without a quote. Direct chats keep their usual behavior. The local status file keeps the
failure time, safe reason and private delivery choice for retries. A private notice stays private
after a restart, even if the setting changes. A retry also uses private delivery if the setting
went on while the notice waited. The session checks the destination again before it sends a
failure reaction or notice. The encrypted reply chain keeps the group sender ID so the host can
remove the receipt reaction after a restart. A failure notice uses a message ID with a fixed suffix.
Other hosts ignore that ID before they check the text for a request or an approval.

Each allowed contact and group has a mode: “Can give work” (`reply`, the default) or “Read only”
(`read`), in the `mode` column of `projection_messaging_allowed_senders` (migration 69). A message
from a read-only chat gets the `save` sender decision (`whatsapp-senders.ts`): OpenBot saves it, with
its author and files, for `messaging_history`, and starts no turn, also for a mention or a reply to
an OpenBot post. `WhatsAppSession` refuses each send to a read-only chat (`place_read_only`) right
before the socket sends it, so a reply, a reaction, a “Working on it…” line, a deletion, a
`messaging_post` and a send that waited in the chat queue when the mode changed all stay out of the
chat. `messaging_list_places` marks the place with `readOnly`, and `messaging_post` tells the agent
to answer in its own conversation. An older release refuses a database at version 69, so a downgrade
cannot make a read-only chat answer again. The optional capability `whatsapp-read-only-v1`
([`whatsapp-read-only-v1.ts`](../../packages/contracts/src/team-protocol/whatsapp-read-only-v1.ts),
host route [`route-whatsapp-read-only.ts`](../../src/main/team-api/route-whatsapp-read-only.ts))
lists the read-only sender ids of each number and sets the mode of one sender; owners and admins
only. A client merges the list into the released overview (`withWhatsAppReadOnly`), and shows the
mode only while the host has the capability. Only protocol 10 peers get it.

An allowed group can also be set to “Every message”, in the `every_message` column of
`projection_messaging_allowed_senders` (migration 76). Read only wins: setting a group read only
clears `every_message`, and setting a group to every message sets its mode to `reply`. Each message of
such a group starts the orchestrator, also without a mention or a reply to an OpenBot post
(`answersEveryMessage` in `whatsapp-senders.ts`, `whatsapp-events.ts`). A message that quotes an
OpenBot post continues that thread; all other messages of the group share one conversation, as a
direct chat does. The owner's own messages in the group still get the `save` decision, because on a
personal number OpenBot posts as the owner. Each turn prompt in such a group tells the agent to answer
`NO_REPLY` when the message is not for it (`messaging-prompt.ts`), and OpenBot shows no status
reactions there, so the group does not see 👀 on each message. The optional capability
`whatsapp-every-message-v1`
([`whatsapp-every-message-v1.ts`](../../packages/contracts/src/team-protocol/whatsapp-every-message-v1.ts),
host route [`route-whatsapp-every-message.ts`](../../src/main/team-api/route-whatsapp-every-message.ts))
lists the every-message group ids of each number and sets the value of one group; owners and admins
only. A client merges the list into the released overview (`withWhatsAppEveryMessage`), and shows the
“Every message” option only while the host has the capability. Only protocol 10 peers get it.

The phone uses the same routes in Marketplace › Apps › WhatsApp
(`apps/mobile/src/features/servers/components/whatsapp-connector-page.tsx`). It links only with a
pairing code, because the WhatsApp app on the same phone cannot scan a QR code on its own screen. The
link page reads `linkState` every second while it waits, and cancels the link when the person leaves
the page before `linked`. The phone adds the WhatsApp Orchestrator with no model choice, so the host
uses its default provider and model. A host older than this capability shows no WhatsApp row.

The optional capability `onepassword-connector-v1`
([`onepassword-connector-v1.ts`](../../packages/contracts/src/team-protocol/onepassword-connector-v1.ts),
host route [`route-onepassword-connector.ts`](../../src/main/team-api/route-onepassword-connector.ts))
carries 1Password. A server often has no screen for the 1Password app, so an owner or admin pastes a
service account token in Marketplace › Apps › 1Password. The token goes to the host once, in `connect`. The
host checks it with 1Password and keeps it in its own encrypted store. No answer carries it. Status
and disconnect act on that host only. A host older than this capability hides 1Password.

### Bitwarden on a joined server

The optional capability `bitwarden-connector-v1`
([`bitwarden-connector-v1.ts`](../../packages/contracts/src/team-protocol/bitwarden-connector-v1.ts),
host route [`route-bitwarden-connector.ts`](../../src/main/team-api/route-bitwarden-connector.ts))
carries Bitwarden and self-hosted Vaultwarden. A session key unlocks only the CLI data of the
computer that made it, so the host signs in with its own `bw`. An owner or admin enters the server
address, the personal API key and the master password in Marketplace › Apps › Bitwarden. They go to the host
once, in `connect`; no answer carries them. `connect` answers `connecting` at once, because the
first sign-in can download `bw` and sync the vault for longer than the 15-second request limit. The
client reads `status` every 2 seconds until the state changes. The host stores the record only after
it unlocks the vault and finds the folder `Shared with OpenBot`, and unlocks again from it after a
restart. The host must reach the server address over HTTPS; the instance firewall of
[several instances on one host](../docker.md#several-instances-on-one-host) blocks private
addresses. A host older than this capability hides Bitwarden.

The phone uses the same routes in Marketplace › Apps › Bitwarden
(`apps/mobile/src/features/servers/components/bitwarden-connector-page.tsx`). It reads `status`
every 3 seconds while the page shows, as for the other connectors, and keeps no copy of the API key
or the master password. For a host older than this capability, the phone shows Bitwarden as
"Desktop app only", with no action.

### Password managers on a joined server

The password-manager engine
([`password-managers-service.ts`](../../src/main/password-managers/password-managers-service.ts))
keeps one driver for each manager
([`driver.ts`](../../src/main/password-managers/driver.ts)). A driver owns the sign-in, the stored
access, the CLI and the logins of its manager. The engine owns the list, the checks that every
manager shares, and the login sources of `password-vault-router.ts`. Proton Pass is its only
driver: 1Password and Bitwarden keep their own services, panels and capabilities, and the router
reads their logins directly. A new manager needs a driver, an id in `PASSWORD_MANAGER_IDS` and a
Marketplace descriptor; no new IPC group or route.

The optional capability `password-managers-v1`
([`password-managers-v1.ts`](../../packages/contracts/src/team-protocol/password-managers-v1.ts),
host route [`route-password-managers.ts`](../../src/main/team-api/route-password-managers.ts),
protocol 9) carries `list`, `connect`, `cancel` and `disconnect` for every manager of the host. All
routes are for an owner or admin. An access key or an extra password goes to the host once, in
`connect`; no answer carries it. The host refuses a manager that it does not know and a method that
the manager's status does not list.

Proton Pass has two methods. With `browser`, the host runs `pass-cli login` in a temporary session
and reports Proton's sign-in page in `signInUrl`. The client opens that page on its own computer
only when it is an `https:` page on `account.proton.me`
([`password-managers-handlers.ts`](../../src/main/ipc/password-managers-handlers.ts)); the renderer
never names a URL. When the account has an extra password, the status step is `extra-password`, and
the client sends it with `connect`. The CLI reads it from a FIFO (a named pipe on Windows), never
from an argument or a file on disk. The host then finds or makes the vault `Shared with OpenBot`,
makes an agent access key that reads only that vault and ends after one year, and signs the
temporary session out. With `key`, the user pastes an agent access key that they made. The host
keeps only the access key, in `openbot-protonpass-connector-v1.json`, and the CLI session in
`<userData>/provider-state/protonpass-host`. It installs the `pass-cli` release that
[`proton-pass-cli-installer.ts`](../../src/main/password-managers/proton-pass-cli-installer.ts)
pins, with a SHA-256 per target, into `<userData>/provider-state/protonpass-cli`. Disconnect removes
the record and the session; the agent access key stays on the Proton account until it ends or the
user removes it there.

## NEAR Intents wallet

The Crypto tab of the Vault connects one NEAR Intents agent account (Agent API, SDK
`@near-intents-agent-api/sdk`) for agent payments. Main owns it:
[`near-wallet-service.ts`](../../src/main/near-wallet-service.ts) and
[`near-wallet-store.ts`](../../src/main/near-wallet-store.ts). The renderer, the backend and the
agent processes never get the partner key, the grant token or a signature.

- **Owner.** A passkey. OpenBot does not support an EVM wallet owner. Each owner action (register, create, grant, budget, freeze,
  unfreeze, auto-pay, a vote on a payment) opens `/near/sign` of the account service in the system
  browser ([`near-wallet-signing.ts`](../../src/main/near-wallet-signing.ts)). The request is in the
  URL fragment, which no server gets. The page returns the signature with
  `openbot://near-signature?nonce=…&data=…`; a development build uses a loopback listener. Main takes
  only the result of the one waiting nonce (32 random bytes, used once) and checks its shape and the
  passkey key type.
- **Paused state.** Pause marks the wallet paused on the host first, so payments stop at once, then
  signs `agent_freeze`. When NEAR answers `wallet_already_frozen` or `wallet_already_unfrozen` at
  `generate-intent`, OpenBot takes the action as done. So a pause that NEAR did not apply can be
  turned off again.
- **Joined servers (`near-wallet-v1`).** The owner and admins of a server manage its wallet from the
  desktop client and the web client. The host runs the wallet and keeps its file and grant; a client
  gets only the status. Routes are in
  [`route-near-wallet.ts`](../../src/main/team-api/route-near-wallet.ts). A member's owner action runs
  with `NearMemberSigning`: the host does not open its own browser, and the route answers when the
  signing page is ready (or after 60 s). The client then asks `signing-page` and opens it in its own
  browser:
  - **Desktop client:** `returnTo: "app"`. The page returns `openbot://near-signature`, and
    [`relayed-near-signatures.ts`](../../src/main/relayed-near-signatures.ts) sends it to the server
    that gave that nonce.
  - **Web client:** `returnTo: "web"`. The page opens `/near/signed` on the OpenBot site, which gives
    the result to the open `/app` tab through a `BroadcastChannel` (`openbot:near-signature`). That
    tab sends it to the host with the `signature` route. A web owner action opens a blank tab in the
    click, so that the browser does not block the page.

  A client opens a page from the host only when it is `/near/sign` of its signing origin. The host
  takes a signature only for its one waiting nonce, as on this computer. A vote on a payment from a
  remote chat card still starts on the host; the card's "Open signing page" button opens the page on
  the client. Mobile has no wallet screen.
- **Grant.** OpenBot holds an agent grant for 30 days. Payments use it; Renew signs a new one.
- **Payments.** An agent calls `request_near_payment`
  ([`attention-registry.ts`](../../src/backend/agent/attention-registry.ts)). All agents can ask, also
  agents made later, until the owner chooses a list on the wallet page; a wallet stored with a list
  keeps it. A new wallet's daily budget is $25. A request from a Slack, Discord or Telegram chat is
  refused. A payment that no rule allows waits for the owner on the chat card. A rule of "Pay without asking" allows a
  recipient for a domain up to a daily USD limit; the first rule turns off `owner_approval` with one
  signature. The Agent API keeps the daily budget of all payments.
- **No double payment.** A payment is stored with its idempotency key before it is sent. A lost
  answer is `uncertain`: OpenBot sends it again with the same key, also after a restart, for one hour.
- **Test.** `bun run test:near-wallet-e2e` runs the service against a fake Agent API on 127.0.0.1
  with a real P-256 passkey owner key. The real Agent API has no test network; do not run payments
  against it without the owner's consent.

## Add a Team API capability

A new remote feature is a new optional capability. Do not change a shipped capability: released
Team API adapters stay while a release in the support window speaks them (see [Team API compatibility](team-api.md)). Worked example:
`sign-in-relay-v1`, which follows `mcp-sign-in-app-v1`.

1. **Frozen codec.** Add `packages/contracts/src/team-protocol/<name>-v1.ts`. Build each route with
   the helpers of [`admin-wire.ts`](../../packages/contracts/src/team-protocol/admin-wire.ts)
   (`adminRoute`, `fields`, `string(max)`, `nullable`). Export the capability name, the routes and
   the codec map. Write the contract in the PR: what each route does and who can use it.
2. **Package export.** Add `"./team-protocol/<name>-v1"` to
   [`packages/contracts/package.json`](../../packages/contracts/package.json).
3. **Codecs.** Spread the codec map into `CODECS` in
   [`optional-routes.ts`](../../packages/contracts/src/team-protocol/optional-routes.ts).
4. **Capability list.** Add the capability at the end of `TEAM_CAPABILITY_REGISTRY` in
   [`current.ts`](../../packages/contracts/src/team-protocol/current.ts), with the `V10` placement.
   Every capability list comes from this table. Protocols 7 to 9 read a limited number of
   capabilities and their lists are full, so only a protocol 10 peer sends or gets a new capability.
5. **Host route.** Add `src/main/team-api/route-<name>.ts`. Return `"unmatched"` for other paths,
   refuse with `400` when the capability is off, and call `requireAdmin` for admin routes. Register
   it in `TeamApiServer.#handle` in [`team-api-server.ts`](../../src/main/team-api-server.ts), and
   advertise the capability in `#protocolSupport` only when its dependency is present. Add the
   dependency type to [`team-api/dependencies.ts`](../../src/main/team-api/dependencies.ts), and
   create it in [`application-services.ts`](../../src/main/application-services.ts), which passes it
   through [`host-service.ts`](../../src/main/host-service.ts).
6. **Client gate.** Add the capability to the explicit list in `serverSupportsCapability`
   ([`server-capabilities.ts`](../../src/renderer/src/features/servers/server-capabilities.ts)), so
   an older host that never sent it is not given the benefit of the doubt. In main, gate with
   `remoteServers.supportsCapability(serverId, CAPABILITY)`.
7. **Browser client.** Add the requests to
   [`team-admin-requests.ts`](../../packages/team-client/src/team-admin-requests.ts), and gate them
   on the host's capabilities in the web client.
8. **Bootstrap.** Make sure that the capability is not in bootstrap.
9. **Text.** Error messages use `sourceText(key)` with keys in all languages of `@openbot/i18n`.

## Test a sign-in through a joined server

1. Two clients: `bun run dev:test-client` starts the services, the app and a second client with its
   own profile (see [README.md: Commands](../../README.md#commands)). Join the app from the second
   client as an admin. Add a URL MCP server with OAuth on the host, and press Sign in on the client.
   The page must open in the client's browser, and the host must show the server as signed in.
2. Paste fallback: hold port 28417 on the client with another program, and sign in again. The dialog
   asks for the address. Paste the address from the browser. The host must sign in.
3. Browser client: open `/app` and sign in to the same server. The dialog shows "Open sign-in page"
   and the paste field.
4. Check the logs of both computers. They must not contain `code=`, the code or the `state`.

Use `bun run dev:automation` for snapshots and screenshots. Do not drive another worktree's app.

## What cannot be relayed

| Flow | Why |
| --- | --- |
| A sign-in that returns to a public `https:` address of the provider | The provider finishes it by itself. The host only waits. Nothing comes back to a loopback port. |
| A sign-in that opens an app on the host, such as Pi, which opens Terminal | The step happens on the host's screen. There is no page address to open somewhere else. |
| A vault that approves in its desktop app, such as 1Password or Bitwarden | The approval is in the vault app on the host. A relay cannot approve for it. 1Password on a joined server uses a service account token (`onepassword-connector-v1`); Bitwarden uses an API key and the master password (`bitwarden-connector-v1`). Proton Pass signs in on the host and the client opens Proton's page (`password-managers-v1`). |
| The Slack development return address (`returnUrl`) | Development builds only. It returns to `http://127.0.0.1:<port>/...` on the host, and the relay does not carry it. Use the hosted install. |
| An agent link for a member who is not an admin | The relay routes are admin only. The link opens as it is, and its callback cannot reach the host. |
| An agent link in a command, tool output or commentary | The host relays only a link that the text of an agent message holds. |
| A CLI that opens its own browser and honors no `BROWSER` | The host never gets the page address. Grok, Cursor and Cline use a code kind. |
| The iPhone app | It does not take relayed sign-ins. It keeps its current behavior. |

## The browser extension on X

The extension (`apps/browser-extension`) sends a post from X to the user's X agent
(`X_AGENT_LISTING_ID` in `packages/contracts/src/browser-extension-x.ts`, a Marketplace Agent in
`marketplace/production-catalog`). On desktop and web, the user adds this agent with the X app of
the Marketplace (`MarketplaceXAppPage` in `packages/ui/src/features/marketplace`), not from the Agents
tab. Its setup has two steps, as a chat app has: get the extension (`X_EXTENSION_URL`), then add the
agent through the usual Marketplace install. `X_EXTENSION_URL` is the Chrome Web Store page of the
extension (ID `eggdpikcggoicfcfdpdihfkinajchpfj`, also in `BROWSER_EXTENSION_IDS` of
`apps/auth-api/wrangler.jsonc`). The X app shows on this computer, and on a joined server only for an
admin that can install agents (`agent-install-v1`), as Discord and the other chat apps do.
There are three parts:

- **Content script** (`src/x-content.ts`, built as one IIFE file, `x-content.js`). It finds the parts of
  an X page with CSS selectors only. When a reply mentions @OpenBot_ and the server answers `ready`, it
  sets `data-openbot-x-reply="armed"` on the reply button, and CSS gives the button the OpenBot look and
  motion. On a click (or Cmd/Ctrl+Enter), a capture listener reads the post, the posts above it and the
  author's next posts (no replies by other people), and gives them to the worker. It does not stop the
  event and does not click for the user: X posts the reply from the user's own click or its own
  Cmd/Ctrl+Enter shortcut. The same request about the same post is not sent again within 5 minutes, so
  a Reply click after a Cmd/Ctrl+Enter that X did not post makes no second thread. The X automation
  rules forbid scripting the X website, so the extension only reads X pages, and the X agent never
  opens X.
  When the answer is not `ready` for a reason that the user can fix (signed out, no X agent on the
  server that the extension uses, or no connection to the server), the answer has a `hint` text. The
  script then sets `data-openbot-x-reply="blocked"`: the button shows a grey OpenBot logo, and its hover
  text gives the reason and the next step. A click on it sends nothing to the agent, so X posts a normal
  reply. A short state (`not-asked`, `panel-connecting`) has no hint and changes nothing.
  Chrome does not put a new content script into the tabs that are open when the extension installs or
  updates, and the old copy there can no longer reach the extension. So `onInstalled` loads the script
  and its CSS (`chrome.scripting`) into each open X tab. A new copy first sends a cancelable page event
  (`openbot-x-reply-copy`); a live copy cancels it, and then the new copy does not start, so a tab never
  runs two live copies. A copy stops itself (observer, listeners, the buttons that it marked with its
  own `data-openbot-x-reply-owner` id) when `chrome.runtime.id` is gone. The attribute names changed
  from `data-openbot-x` to `data-openbot-x-reply`, so a copy from an earlier release that still runs
  in a tab cannot un-arm the new copy's button or stop its click.
  Each part has selectors for the earlier X web app (`data-testid`) and for the X web app of November
  2026, which has no test ids: its text box is a `textarea`, so the script reads its value. That app
  shows no `<time datetime>`, so the time comes from the status ID in the post link (an X ID holds its
  creation time). In the reply dialog the post has no link; the script then takes the ID from
  `in_reply_to` in the page address when the address has one.
- **Worker** (`src/background.ts`). It answers the selectors, and keeps each post in a queue
  (`src/x-outbox.ts`, `chrome.storage.local`) until the server has it. Each post keeps one
  `clientMessageId`, and the host answers a repeated id with the first receipt for a day, so a retry
  makes no second thread. A failed send waits 30 s, then longer, up to 30 minutes (`chrome.alarms`
  wakes the worker). A browser start (`onStartup`, or `onInstalled` for an extension that Chrome loads
  again) and a side panel that has connected send every waiting post at once. Each failure says whether it may have
  reached the server (`XSendResult.reached`): a post that no attempt can have sent waits up to 7 days,
  and one that an attempt may have sent is tried only for 23 hours after that attempt. Nothing of
  OpenBot shows on X for a post that waits; a post that arrives after a failed attempt, or that is
  dropped, gets a browser notification. The worker cannot load a language, so it keeps the texts that the last
  `status` answer brought. The side panel shows the posts that wait, with "Send now". The selectors come from the account service (`X_PAGE_RULES_ROUTE`, at most once an
  hour, by hash) and stay in `chrome.storage.local`. A copy whose hash does not match is dropped. The
  content script tries the served selectors first, then the built-in ones (`X_PAGE_RULES_DEFAULT`).
- **One connection at a time.** The account service gives a sign-in one logical session per server
  (`startSession` in `apps/auth-api/src/server/remote-control-plane.ts`), and the server keeps one
  connection per session, so a second connection of the same sign-in takes the session of the first.
  Each open side panel holds a port (`PANEL_PORT`) to the worker. While a panel is open, the worker
  passes `status` and `send` to it (`src/x-agent.ts` with the panel's connection), closes the offscreen
  page, and does not open a second panel. With no panel, the offscreen page (`offscreen.html`,
  `src/offscreen.tsx`) makes the connection. Chrome gives an offscreen page `chrome.runtime` only, so it
  reads and writes storage through the worker, which takes these requests only from that page. It
  closes after 10 minutes with no work. Two panels in two windows still take the session from each
  other.

The E2E (`scripts/browser-extension-e2e.ts`, step 7) uses a local copy of an X post page whose reply
button has a test id that only the served selectors know, then a local page in the markup of the new X
web app that only the new selectors find.

## Agents on the member's Chrome (host side)

A member can share tabs of the member's own Chrome with the agents of a server, through the OpenBot
Chrome extension (`client-browser-v1`, `packages/contracts/src/team-protocol/client-browser-v1.ts`).
The extension is a remote client, so no new data channel is necessary:

- **Presence.** The extension sends `POST /v1/client-browser/presence` (`{ sharing, tabs }`, at most 50
  tabs) when sharing starts or changes, and every 30 s. `ClientBrowserHub` (`src/main/client-browser-hub.ts`)
  keeps it per member and logical session. It ends at `sharing: false`, when the last event connection
  of the session closes (`team-api-server.ts`), or after 75 s with no presence. The newest session of a
  member that started to share gets the commands.
- **Commands.** The hub sends each command as the `client-browser-command` event to the event
  connections of that session that read the capability, and to no other member. The extension answers
  with `POST /v1/client-browser/result`. The hub accepts the answer only from the same member and
  session, waits at most 120 s (the person's approval included), and stops waiting when the tool call
  is cancelled. A command that the contract decoder refuses never leaves the host, because the client
  closes its event stream on a malformed event.
- **Tools** (`src/backend/agent/client-browser-tools.ts`). A shared tab has the id
  `chrome:<member key>:<Chrome key>:<tab id>`; the member key is a short hash of the member id, and the
  Chrome key a short hash of the session that shares the tab, so a command reaches only the Chrome that
  listed the tab (else `not-found`). Only a turn with a message from a session that shares Chrome tabs
  reaches a Chrome: the Team API request context sets `fromChrome` from the hub, the routes pass it to
  `sendMessage` and `startTask`, and the agent service keeps those delivery ids in memory (the newest
  200; a message that waits through a host restart counts as an app message). Such a turn gets a note
  in its prompt to work in that Chrome, and `list_tabs` adds the shared tabs of each Chrome of the one
  person who requested it (`#turnRequesters`). `open` with `browser: "chrome"` opens a tab in that
  person's newest shared Chrome. A message from the OpenBot app or the web app, a routine run, or a
  message from another agent reaches no Chrome, and the agent instructions do not mention Chrome.
  On a Chrome tab, only `snapshot`, `screenshot`, `navigate`, `click`, `type`, `press`, `scroll`,
  `wait_for`, `run_script` and `close_tab` run; each other tool (Vault, secrets, takeover, uploads,
  `evaluate`) gets a refusal, and so do a role target and `nth`.
- **Fewer turns.** Each model turn costs more time than the command in Chrome, so the host saves
  turns with the released commands only; the wire does not change. `open`, `navigate`
  and `wait_for` send a `snapshot` command after the action and return the page in the same call, as
  their tool descriptions say (`open` reads the new tab). `click`, `type`, `press` and `scroll` do the
  same with `snapshot: true`. When that read fails, the call still succeeds with `snapshotError`,
  because the action happened and the agent must not do it again. `run_script` runs in the same
  QuickJS sandbox as for the OpenBot browser (`runBrowserScript`). Each `navigate`, `click`, `type`,
  `press`, `scroll`, `waitFor` with text and `snapshot` step is one Chrome command; `sleep` and
  `waitFor(ms)` stay on the host; another step (`evaluate`, `hover`, `selectOption`, `setChecked`, a
  page function) throws in the script and sends nothing. A `snapshot()` step gives the page text to
  the script. The result is the script summary and one final snapshot. When the last step was a
  `snapshot()`, the host uses that read and sends no other command. The time that a person takes
  to approve a site counts in the script's `timeoutMs`.

### The extension side

The extension (`apps/browser-extension`) shares the user's open web tabs while the user is signed in
and the "Share browser tabs" switch in Settings is on. The switch is stored in
`openbot.client-browser.sharing-enabled.v1`; only a stored `false` turns sharing off, so sharing stays
on after an update until the user turns it off. While it is off, the presence has no tabs, a command
gets `not-shared`, and the offscreen page closes when it is idle. A tab that an agent works in joins the Chrome tab group "OpenBot" of its
window.

- **Worker** (`src/client-browser-worker.ts`). Only the worker can use `chrome.debugger`, so it owns the
  group, the approvals and the commands. `openbot.client-browser.sharing.v1` keeps
  only the ID of the OpenBot group, and the worker ignores an `{ off: true }` that an older version
  stored. The worker
  answers the presence (the open web tabs, the active tab first, at most 50), and tells the page with
  the connection when a tab opens, closes or changes. A command groups its tab on attach, unless the tab
  is in another group.
- **Connection** (`src/client-browser-link.ts`). The page that holds the server connection (the side
  panel, else the offscreen page) sends the presence when it changes (at most once in 5 s, and an
  unchanged presence only every 30 s) and at once after a reconnection. It passes each `client-browser-command` event to the worker and posts the worker's
  answer to `/v1/client-browser/result`. While sharing is on, the offscreen page does not close when it
  is idle, and the worker opens it when the last panel closes or the browser starts.
- **Commands** (`src/client-browser-executor.ts`). CDP 1.3 on any open web tab: it attaches on demand,
  puts the tab into the OpenBot group of its window, and detaches after 30 s with no command. Page
  scripts run in one isolated world per tab, made again after a navigation. `snapshot` keeps a map from
  each `ref` to its element in that world, where page scripts cannot change it. A command gets `not-found` for a closed tab.
  A page dialog (`alert`, `confirm`, `prompt`, `beforeunload`, also from a frame) stops the tab. The
  executor never answers it: each command on that tab except `close_tab` then fails at once, also a
  `navigate`, which would close the dialog for the person. The text first tells the
  agent to ask the person to answer it in Chrome, says whether it opened while the command ran, then
  gives the tab title and the dialog type and text (at most 500 characters). The tab stays attached
  until the dialog closes or the top frame navigates. The host redacts the failure text before the
  agent gets it. `scripts/browser-extension-dialog-e2e.ts` checks this in Chromium.
  While a command runs, a bar at the bottom of the page shows the agent label and "Take over". A
  trusted click on the page (not on the bar, and not the click that the agent sends) or "Take over"
  gives the tab to the person. Only the top frame listens: a click inside an embedded frame does not
  pause the agent, so the person uses "Take over" there. The bar hides while the agent clicks a point under it. The page does
  not use `Runtime.enable`, which sites can detect: the worker keeps one `Runtime.evaluate` with
  `awaitPromise` open in the isolated world, and the page answers it with `take` or `release`. While
  the person controls the tab, it stays attached, and each command on it waits outside the worker
  queue, at most until its deadline, without running. Commands on other tabs do not wait. An input
  step that was about to run stops and waits in the same way. When the person clicks "I’m done", the
  command answers that the person gave the tab back and that the agent must read the page again.
  Until a `snapshot` or `screenshot` of that tab succeeds, each other command on it except `wait_for`
  answers the same way and does not run: the agent planned it before it saw the changes of the person.
  When no command waits on the tab for 2 minutes, the bar fades, and the executor detaches and ends
  the control of the person. A navigation shows the bar again.
  `scripts/browser-extension-take-control-e2e.ts` checks this in Chromium.
  After `open`, `navigate`, `click`, `press` and `type` with `submit`, the executor does not wait for
  the full `load` (images, ads) or a fixed time. It watches the tab with `Network.enable` (no bodies
  kept) only while the command runs, and answers when the page is calm: no document, XHR or fetch
  request open for 100 ms, or 800 ms after the last change when the page never stops. A request to an
  address that already finished in this wait is polling, and does not hold the answer. When the top
  frame navigates, it also waits for `DOMContentLoaded`. The limit stays 15 s, and a dialog ends the
  wait at once. A new tab that it cannot attach to waits for `load` as before. `scroll` answers when
  the position stops, at most 1 s. The cursor moves in 150 ms, and `click` and `type` do not wait for it; the click ripple shows when
  the cursor arrives. A click also waits until 500 ms after
  the click starts (3 s on a download link) to see whether a download starts. This wait runs at the
  same time as the page wait, so a click takes about 0.5 s, not 1.2 to 1.4 s. The X agent's chat of each post is kept for its notification (`openbot.x-chats.v1`,
  the newest 20), and becomes the chat to open only when the user clicks that notification.
- **Approvals.** Before a command, the worker checks the site (origin) of the tab or address. A site
  that is not in `openbot.client-browser.sites.v1` gets a card in the side panel (Allow once / Always
  for this site / Deny). When no side panel is open in the focused Chrome window, the worker also sends
  a notification that stays until the card is answered or ends; a click on it opens the side panel.
  Chrome does not give the window of a side panel, so each side panel sends its window ID over its
  `openbot-panel` port; a panel without one, or a panel page in a tab, counts as not in view.
  While a card waits, the OpenBot toolbar icon shows the badge "!". The card waits 100 s, then the
  command fails with `timeout`. A command also has a deadline 10 s before the host gives up on it
  (120 s from its arrival): after the deadline it does not act, so the agent is never told "timeout"
  for an action that then runs. These ask every time, also on an allowed site, and have no "Always":
  typing into a password field, a field with `autocomplete="cc-*"`, or a field inside a frame or a closed shadow root, which the extension cannot see into (card and login fields are often there); fields in an open shadow root are checked as usual; a download; and a click, key,
  `navigate` or `open` on an address whose path has `oauth` or `authorize` and that has a `client_id`
  parameter. `chrome.debugger` cannot stop downloads (`Page.setDownloadBehavior` is a browser-level
  command that an extension may not send), so the worker uses `chrome.downloads.onDeterminingFilename`:
  for 30 s after an agent acts on a site, Chrome holds each new download from that site (by referrer or
  address) until the person answers. Allow once lets it go on; Deny or no answer cancels it. A download
  link asks before the click. A download that the person starts on such a site in those 30 s asks too.
  The worker adds the listener only while such a 30 s window is open or a download waits for an
  answer, and removes it after: Chrome counts each answer of a listener, also an empty `suggest()`, as
  a filename choice, so a listener that stays on replaces the name and folder that other extensions
  and download managers give their downloads. At start, the worker adds and removes the listener once
  to clear a registration that a stopped worker left.
  A browser that Playwright drives skips the listener, so this check runs in a Chrome that Playwright
  only connects to.

While an agent works in a tab, the executor draws an overlay in the page (`pageOverlay`): a glow
around the page, a bar at the bottom with "<agent> is using this tab" and "Take over", and a cursor
that glides to each click or field (350 ms) with a ripple on the click. It is a shadow root on
`<html>`. Snapshots (which read `document.body`) do not see it, and it is hidden while the agent takes
a screenshot. The host has `pointer-events: none`; only the bar catches clicks, and only a trusted
click on its button counts. The bar hides while the agent clicks a point under it, and an x,y target
skips the overlay. Styles go through the CSSOM and motion through the Web Animations API, which a
page's CSP and Trusted Types allow. It is removed when the debugger detaches, and fades out by itself
36 s after the last command (2 minutes while the person controls the tab), also when Chrome's Cancel
bar detached the debugger first.

The extension E2E (`scripts/browser-extension-e2e.ts`, step 6b) shares a local page and lets the agent
click its button through the card.

Chrome Web Store permission notes (for the store listing):

| Permission | Justification |
| --- | --- |
| `debugger` | When the user shares tabs, the user's own agents read and use the user's open tabs (page text, screenshots, clicks and typing), after the user allows each site. Chrome shows its debugging bar while it is attached. |
| `tabs` | Lists the address and title of the user's open tabs for the user's agents, and opens or closes a tab when an agent asks. |
| `tabGroups` | Puts the tabs that an agent works in into the "OpenBot" tab group, so the user sees them. |
| `scripting` | After an install or update, loads the X reply script into the x.com and twitter.com tabs that are already open, so a mention works there without a page reload. Chrome shows no warning for it, and x.com and twitter.com in `host_permissions` are the hosts of the content script, so Chrome shows no new host warning. |
| `downloads` | Holds a download that starts on a site where the user's agent works until the user allows it in the side panel, and cancels it when the user denies it. The extension does not read, open or list the user's files. |

The Team API E2E (`scripts/team-api-routes-e2e.ts`, "A member's shared Chrome tabs") checks the
capability, presence, delivery to one session, foreign and late answers, denial, timeout, refusals,
the snapshot after `open` and `navigate`, a failed read after a click, `run_script` steps, and the end
of a presence.

## Agents on the member's computer

A member who uses OpenBot on a joined server (a VPS, a hosted server or another member's computer) can
let the agents of that server use the member's own computer: a shell, files, the default apps and a
screenshot (`client-computer-v1`, `packages/contracts/src/team-protocol/client-computer-v1.ts`). The
work runs on the computer that owns it, as in [t3code](https://github.com/pingdotgg/t3code): the host
sends a typed command, and the desktop app runs it with a deadline and sends back the result. No new
data channel is necessary. The model is the same as for the member's Chrome (above).

- **Setting.** Server Settings > General > "Share this computer with agents"
  (`ServerComputerAccessSetting.tsx`), per joined server, off by default. "Approval" is "Ask each time"
  (the default) or "Full access"; the second lets the people who control the server control this
  computer, and the setting says so. The desktop keeps the choice in `computerSharing` of the stored
  server (`remote-server-store.ts`); the IPC endpoints are `agent.getComputerAccess` and
  `agent.setComputerAccess`. The setting shows only for a joined server with the capability.
- **Computer id and name.** The desktop makes one random computer id (`computerId`, a UUID) and keeps
  it with an optional name (`computerName`) in the stored servers file; all joined servers see the same
  id and name. The default name is the first label of the host name (on macOS, hyphens become spaces).
  The "Computer name" field under the setting renames it (1 to 80 characters, spaces collapsed); an
  empty field goes back to the default name.
- **Presence.** `ClientComputerClient` (`src/main/client-computer-client.ts`) sends
  `POST /v1/client-computer/presence` (`{ sharing, computer: { id, name, platform, home, shell, access } }`)
  when the setting changes, and every 30 s. `ClientComputerHub` (`src/main/client-computer-hub.ts`) keeps
  it per member and logical session, with the same end rules as `ClientBrowserHub`: `sharing: false`, the
  last event connection of the session closes and does not come back in 10 s, or 75 s with no presence.
  A member can share more than one computer. The hub lists them newest first, one per computer id, and
  sends each command to the session of the computer that the tool chose.
- **Commands.** The hub sends each command as the `client-computer-command` event to the event
  connections of that session that read the capability, and to no other member. The desktop answers
  with `POST /v1/client-computer/result`; the hub accepts the answer only from the same member and
  session. The hub waits for 120 s for the approval, 15 s for the end of the command and the post, and
  the command's time: `timeoutMs` (1 s to 10 min, default 2 min) for `run`, else 60 s.
- **Tool** (`src/backend/agent/client-computer-tools.ts`). `user_computer` is an `openbot` tool
  (`openbot.tool_call`) with the actions `run`, `read_file`, `write_file`, `list_directory`, `open`,
  `screenshot`, `list_machines`, `rename_machine`, `computer_tools` and `computer_use`. Only a turn whose messages all come from one human
  member who shares a computer can use it; that turn gets a note in its prompt with the name, platform,
  home folder, shell and approval mode of each shared computer. `machine` (a name or an id) chooses the
  computer; it is necessary when the member shares more than one, and an unknown or shared name gives a
  text with the names. `list_machines` answers on the host and sends nothing to a computer.
  `rename_machine` sends the `rename` command, which needs the same approval as the other actions. A
  rename to the current name answers on the host, and a name that another shared computer has fails
  there. A turn of many people, a routine run or a message from another agent reaches no
  computer. A failure text that the computer sends is redacted before the model sees it.
- **Approval.** In "Ask each time" mode, the desktop shows one native question at a time (Deny / Allow /
  "Always allow this agent") with the agent, the server and the full command, target or written text. The question never cuts
  the text: a `run` command, an `open` target or a `write_file` text longer than 1,500 characters, or a
  written text with a format character or a control character other than tab and line breaks, or a `cwd` or `path` longer than 1,500 characters or with any control or format character (a line break included), fails with no question, and the agent is told to write in
  parts with `append: true` and to put a long command in a script file. Commands, paths and targets
  that hold NUL or a format character (`\p{Cf}`, such as a bidirectional control) are refused on the
  host and on the desktop, and so is NUL in a written text, so hidden text cannot change what the person reads. "Always allow this agent" lasts for that agent
  and server until the app quits, the mode changes or sharing stops. The approval deadline counts from
  the arrival of the command, so a question that waits behind another one cannot run a command that the
  host already stopped waiting for. Turning sharing off closes the open questions and stops the running
  commands of that server, and the host answers "not shared". When the host stops waiting for a command
  (the agent turn stops or its deadline ends), it sends the same event with `{ id, cancel: true }`, and
  the desktop closes the question or stops the command and sends no result.
- **Execution.** `run` starts the user's login shell (`$SHELL -lc`, `/bin/sh` when `SHELL` is not an
  absolute path; PowerShell on Windows) in its own process group, with no input. At the deadline it
  ends the whole group (`SIGTERM`, then `SIGKILL` after 2 s; `taskkill /T` on Windows). The result has
  the exit code and the start and end of the output (150 KB at most, terminal control characters
  removed). `read_file` reads at most 150 KB of a regular file (also when the size is 0, as in `/proc`), refuses
  other file types and does not read a binary file; a picture comes back as a JPEG. `list_directory` shows at most 1000 entries. `open` passes `http`, `https` and `mailto` links to
  the default browser and opens other targets as a path. `screenshot` captures the main display as a
  JPEG of at most 700,000 base64 characters. `~` and relative paths start at the home folder.
- **Computer Use** (`client-computer-use-v1`). A desktop that has Computer Use running (the
  `cua-driver` daemon, both macOS grants) and a host with the capability sends `computerUse: true` in
  the presence. Then the tool has two more actions: `computer_tools` gives the names of the driver
  tools, or the input schema of one tool, with no approval; `computer_use` sends `{ tool, arguments }`
  (a name of at most 64 characters, arguments of at most 200,000 characters as JSON) and needs the
  same approval as the other actions. The host refuses both with "not shared" for a computer without
  the flag, because an older desktop cannot decode them. The desktop (`src/main/client-computer-use.ts`)
  sends the call through the tap socket of the agent session `remote:<serverId>:<agentId>`, so the
  member sees the agent cursor, the rim glow and the agent name and color (`agentColor` in the command
  event) as for a local agent. In "Ask" mode, "Allow" covers one call, and "Always allow this agent"
  covers the agent until sharing stops. The approval shows the tool name and the arguments as JSON,
  with the same 1,500-character and hidden-character limits as `run`. One agent's calls run one at a
  time on its session. The tray "Stop" item stops the agent and ends its session; the next call
  asks again, also after "Always" and in "Full access" mode. The tools that change the driver, record
  the screen or start a session are refused with no question. When Computer Use stops on the desktop,
  all sessions end. A `get_window_state` picture is at most 1568 px on its long side and comes
  back as a JPEG. The host waits 90 s for a `computer_use` command. The session ends after 5 minutes
  with no call, or when sharing stops. After it sends the tool list, the desktop sends one
  `list_windows` call to the driver in the background and discards the answer. The first full
  `list_windows` of a driver process takes about 0.5 s, so the agent's first call then takes about
  40 ms. It does not take a screenshot. The turn note names the tool `openbot.user_computer` and says
  that `computer_tools` and `computer_use` are actions of it, not separate tools. Server Settings
  shows a sharing description that mentions the mouse and keyboard only when the host has
  `client-computer-use-v1`.

The web client and the phone app cannot run commands on their device, so they do not share a computer.
A message that the member sends from them can still use a computer that the same member shares
from the desktop app. When no computer is shared, the agent tells the person to turn on the setting in
the desktop app.

`scripts/team-api-routes-e2e.ts` checks the capability, presence decoding, delivery to one session,
foreign and late answers, denial, a missing file, a timeout, refusals and the end of a presence through
the Team API. `scripts/client-computer-e2e.ts` (`bun run test:client-computer`) connects a real hub to a
real client with the real shell and disk in a temporary folder, and checks the approval answers, file
actions, the end of a process group at its deadline, full access, and the end of sharing during an
open question. It writes `.openbot-build/client-computer-e2e/report.json`.
`scripts/client-computer-use-e2e.ts` connects a real hub and client to the real `cua-driver` daemon
and tap, and checks the presence flag, the tool list, a call through the agent tap session, the tray
name and Stop, and the approval after a Stop. It writes
`.openbot-build/client-computer-use-e2e/report.json`.
