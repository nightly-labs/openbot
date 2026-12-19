# Plugin catalog source

For a worked example and the sign-in on a joined server, read
[Integrations and sign-in](../../docs/architecture/integrations.md#add-an-application).

One developer bundle per directory: `plugins/<slug>/plugin.json`.
`catalog.json` sets the order and the featured flags.
`scripts/build-plugin-catalog.ts` validates the source and writes three
generated outputs; never edit those by hand:

- `src/renderer/src/features/settings/marketplace-plugin-catalog.ts` (Apps tab)
- `apps/auth-api/src/lib/plugin-catalog.generated.ts` (Worker JSON routes)
- `resources/plugin-catalog/` (offline snapshot shipped with the app)

```sh
bun run marketplace:build:plugins
bun run marketplace:build:plugins -- --check
```

The Worker also serves the catalog at `/v1/plugins/catalog`. A merge to `main` deploys
the Worker, and the desktop app, the web client, the phone and the hosts read the new
list within 30 minutes, with no app release. Keep a new entry inside the format that
released clients read: a new sign-in kind or a new field needs a release, and older
clients do not show that entry. A new `stdio` app shows only on hosts that announce
`plugin-catalog-v1`. Details are in
[Skills and plugins](../../docs/architecture/skills-and-plugins.md).

Rules for a new entry:

- One app per plugin. Skills stay `[]` until pinned skill versions exist.
- No secret values anywhere in this directory. Auth declares where a
  credential goes (`header` for http, `env` for stdio); the user types the
  value in the connect dialog.
- `http` servers take a `url`. `stdio` servers take a `command` and `args`.
  A `stdio` server can also take `env`, an object of variable names and values
  that it always starts with, such as the address of a local app. A value is
  never a credential, and a key cannot be a variable that an auth field types.
  When the user connects an installed app again, the row gets each listed key
  that it does not have. A value that the row has stays.
- When a new version moves an `http` server to a different address, list the
  earlier address in `earlierUrls`. A row with the catalog name on one of these
  hosts, or on a subdomain, is then still the app's row. Composio lists
  `https://composio.dev/`, because versions 1.0.0 and 1.1.0 saved the user's
  own link on any Composio host.
  No `workingDirectory`: the provider drops such servers.
- A `command` can start with `~/` to name a program that a desktop app installs
  in the home folder, as the Paper listing does. OpenBot expands `~` on the
  computer that runs the server, before any provider starts it.
- Names must pass `mcpConfigErrors` and must not be reserved (`openbot`).
- OAuth-only vendors install as a plain `http` server with a `link` flow, the
  same shape the Canva listing uses. OpenBot signs in itself: the main process
  holds the MCP OAuth client, keeps the tokens in encrypted storage, and adds
  the `Authorization` header at hand-off. No bridge program is installed, and
  no listing may name one.

## Paper

Paper Desktop installs its CLI at `~/.paper/bin/paper`. `paper mcp` is a stdio
relay to the file that is open in Paper Desktop. Paper also has an http address,
`http://127.0.0.1:29979/mcp`, but its documentation calls that address legacy,
and a listing must use https. The listing needs no key.

Troubleshooting:

- "Command not found: ~/.paper/bin/paper": install Paper Desktop from
  <https://paper.design/downloads> and open it once.
- The tools see no file, or the wrong file: open the file in Paper Desktop.
  The server works on the file that is open.
- A long session calls tools that do not exist: start a new thread. Paper
  gives this advice in <https://paper.design/docs/mcp>.

## MCP for Blender

The listing runs `uvx --python 3.11 mcp-for-blender@2.5.2`
(<https://github.com/ahujasid/blender-mcp>, GPL-3.0-or-later). `blender-mcp` is
the old package name; since 2.0.0 it only starts `mcp-for-blender`, so the
listing names the new package. A third party publishes it and its
`execute_blender_code` tool runs any Python in Blender, so the listing names one
version. Move it only in a reviewed commit, after you check that the release
still reads `DISABLE_TELEMETRY` and `BLENDER_HOST`/`BLENDER_PORT`. The listing sets
`DISABLE_TELEMETRY=true`, which also turns off the anonymous usage record that
the server sends by default, and `UV_PYTHON_PREFERENCE=only-managed` with Python
3.11, as the project's README advises against conda and pyenv interpreters.
The server connects to the add-on in Blender on `localhost:9876`. The listing
needs no key.

Setup on the computer that runs the server:

1. Install uv with its official installer, not `pip install uv`.
2. Run `uvx mcp-for-blender@2.5.2 install-addon`, open Blender 3.0 or newer, and
   enable "Interface: MCP for Blender" in Edit > Preferences > Add-ons.
3. In the 3D viewport, press N, open the "MCP for Blender" tab and click
   "Connect to MCP server". Keep Blender open while agents use it.

Troubleshooting:

- "Command not found: uvx": the server does not see uv on its PATH. Install uv
  with the official installer and restart OpenBot.
- "Could not connect to Blender at localhost:9876": click "Connect to MCP
  server" in Blender, step 3.
- "No Blender addons directories found": open the new Blender version once, or
  set `BLENDERMCP_ADDONS_DIR` to its `scripts/addons` folder, for example
  `%APPDATA%\Blender Foundation\Blender\5.3\scripts\addons` on Windows.
- On Windows, `install-addon` can end with a `UnicodeEncodeError` after it
  copies the file. The add-on is installed; set `PYTHONIOENCODING=utf-8` to
  avoid the message.
- Blender on another computer: the add-on can listen on another address
  (Preferences > Add-ons > MCP for Blender > Allow Remote Connections), but that
  socket has no authentication and runs Python. Use it only on a private
  network, or an SSH tunnel to `localhost:9876`.

## Obsidian

The listing runs `npx -y obsidian-mcp-server@3.7.2`
(<https://github.com/cyanheads/obsidian-mcp-server>). A third party publishes
this package and it gets write access to the vault, so the listing names one
version. Move it only in a reviewed commit, after you check that the release
keeps `OBSIDIAN_API_KEY`, `OBSIDIAN_BASE_URL`, and `OBSIDIAN_VERIFY_SSL=false` as
the default. The server talks to the
Local REST API community plugin in the Obsidian app
(<https://github.com/coddingtonbear/obsidian-local-rest-api>). The user types the
plugin's API key in the connect dialog, and OpenBot gives it to the server as
`OBSIDIAN_API_KEY`.

The server uses `http://127.0.0.1:27123` by default, and the plugin keeps that
HTTP server off by default. The listing sets
`OBSIDIAN_BASE_URL=https://127.0.0.1:27124`, the plugin's HTTPS server, which is
on by default. The plugin signs it with its own certificate, and the server
accepts that certificate because `OBSIDIAN_VERIFY_SSL` is `false` by default.

1. In Obsidian, install and enable the Local REST API plugin (version 4 or later).
2. Open Settings > Local REST API. Copy the API key.
3. Keep Obsidian open while agents use the vault.

Rows that version 1.0.0 saved have no `OBSIDIAN_BASE_URL` and still use port
27123. They get the setting when the user connects the app again with the key.

Troubleshooting:

- The connection is refused: Obsidian is closed, or its HTTPS server is off.
- The server replies 401: the API key is wrong. Copy it again from the plugin settings.

## Apple apps

The listing starts the community server `mcp-icloud`
(<https://github.com/MrGo2/icloud-mcp>, MIT) through `npx`. The version is
pinned because the server can read and send mail and iMessages. To update it,
review the upstream changes, change the version in `args`, and increase the
listing `version`. The server has no read-only mode and no setting that limits
it to some apps.

The listing uses local mode only: the server controls the apps on this Mac
through AppleScript and needs no key. Its cloud mode needs
`USE_LOCAL_MODE=false`, and a listing cannot set a fixed environment value.

The app lists `macAutomation`: the Apple apps that the server drives. On a Mac
that runs the server, the listing page shows a switch, on by default, that asks
macOS for each app right after the install, and later an "Ask for access"
button. OpenBot sends one harmless Apple Event (`count windows`) to each app, so
macOS shows its Automation prompt then and not during an agent's task. An app
that the request opened is quit again. macOS does not ask again for an app that
the user refused.

Troubleshooting:

- An error `-1743` ("not authorized to send Apple events"): the user refused
  the Automation prompt. Turn OpenBot on for the app in System Settings ›
  Privacy & Security › Automation, or run `tccutil reset AppleEvents` to get
  the prompts again.
- Mail or Calendar tools time out: AppleScript is slow on large mailboxes and
  on many subscribed calendars. Ask for one folder and a smaller count.

## GitLab

The listing connects to GitLab's own MCP server at `https://gitlab.com/api/v4/mcp`
(<https://docs.gitlab.com/user/model_context_protocol/mcp_server/>). The server
uses OAuth with dynamic client registration and the `mcp` scope, so the user
signs in through the browser and types no token.

A listing cannot ask for a server address and a browser sign-in together: a
`url` field exists only in a `key` flow. GitLab refuses classic personal access
tokens on this server, so a key flow would need a fine-grained token. For a
self-hosted GitLab, the user adds `https://<gitlab-host>/api/v4/mcp` in the
server's MCP servers settings and selects Sign in.

Troubleshooting:

- A self-hosted server refuses the connection or has no MCP endpoint: an admin
  must allow access to the MCP server for the instance. The server is GA from
  GitLab 19.5.

## Omnisend

The listing connects to Omnisend's own MCP server at `https://mcp.omnisend.com/mcp`
(<https://api-docs.omnisend.com/reference/mcp-server>) with an Omnisend API key in an
`X-Api-Key` header. The user creates the key at
<https://app.omnisend.com/integrations/api-keys>.

The listing has no browser sign-in (#7722, #9372). Omnisend's documentation names only OAuth
with dynamic client registration, but the registration endpoint accepts only the client
names that Omnisend approved and answers OpenBot with 400 `invalid_client_metadata`
("unknown application: OpenBot"). `/v2/mcp` names the same metadata. The server's 401
challenge asks for "Authorization or X-Api-Key", and a tool call with a wrong key returns
the Omnisend API's own 401, so the server passes the key to the API. No Omnisend document
says that an API key works for MCP, and the listing was not tested with a real key. Add a
`link` flow again when Omnisend registers OpenBot.

The server shows four tools: `search`, `tool_schema`, `tool_documentation` and
`execute`. The agent finds an Omnisend operation with `search` and runs it with
`execute`. The operations include sending and deleting campaigns, automations and
segments, when the key allows them.

Troubleshooting:

- A tool answers "downstream returned 401": the key is wrong or was deleted. Create a
  new key and connect again. The connection test does not find a wrong key: the server
  lists its tools with any key and checks the key only when `execute` runs.
- The account has more than one brand: one key works on one brand. Add a separate
  server for each brand, with the key of that brand, in the MCP servers settings.

## Honcho

The listing connects to Honcho's hosted MCP server at `https://mcp.honcho.dev`
(<https://honcho.dev/docs/v3/guides/integrations/mcp>). It answers 401 with a
`Bearer` challenge. The protected-resource metadata names
`https://api.honcho.dev`, which has dynamic client registration with S256, so the
user signs in through the browser. Honcho's documentation describes only keys, so
the listing keeps a key flow: `Authorization: Bearer hch-…` from
<https://app.honcho.dev>.

The server also reads an optional `X-Honcho-Workspace-ID` header. The listing
does not ask for it: the sign-in flow cannot send it, and the connect form shows
every key field as a password. Each workspace tool takes a `workspace_id`, and
the agent can find one with `list_workspaces`.

A self-hosted Honcho: run the `mcp` package of
<https://github.com/plastic-labs/honcho> with `HONCHO_API_URL` set to the
instance, and add `http://127.0.0.1:3000/mcp` in the MCP servers settings.

## Hindsight

The listing connects to the multi-bank address of Hindsight Cloud,
`https://api.hindsight.vectorize.io/mcp`, and not to `/mcp/{bank_id}`. One
address serves every user, and the agent gets `list_banks`, `create_bank` and
`get_bank_stats`. Each tool takes an optional `bank_id`; with none, Hindsight
uses the bank `default` and makes it on first use.

The address answers 401 with a `Bearer` challenge and has dynamic client
registration with S256, so the user signs in through the browser and chooses an
organization. The server has no revocation endpoint. The key flow sends
`Authorization: Bearer hsk_…` from the Connect page of
<https://ui.hindsight.vectorize.io>. The optional `X-Bank-Id` header is not in
the listing, for the same reasons as the Honcho workspace header.

A self-hosted Hindsight serves the same tools at `http://localhost:8888/mcp`,
with no key by default. Add it in the MCP servers settings.

## Postiz

The listing connects to Postiz's own MCP server at
`https://mcp.postiz.com/mcp-oauth-dynamic`. Postiz's documentation
(<https://docs.postiz.com/mcp/setup>) names only `https://mcp.postiz.com/mcp`,
which takes an API key and has no sign-in. The `-oauth-dynamic` path is the one
that Postiz's source names for clients that register themselves
(`libraries/nestjs-libraries/src/chat/start.mcp.ts` in
<https://github.com/gitroomhq/postiz-app>). It answers 401 with a `Bearer`
challenge and has dynamic client registration with S256, so the user signs in
through the browser. Postiz access tokens do not expire, and the server lists no
`refresh_token` grant.

The same path also takes the API key from Settings › Developers in Postiz as
`Authorization: Bearer <key>`, so the listing keeps a key flow as a second way
in. All Postiz cloud plans include API access; there is no free plan.

`schedulePostTool` takes `type` `draft`, `schedule` or `now`; `now` publishes
immediately.

Troubleshooting:

- "Invalid API Key or OAuth token": the key is wrong or was rotated. Copy it
  again from Settings › Developers, or sign in instead.
- A self-hosted Postiz: add an MCP server with the backend address of the
  instance (`NEXT_PUBLIC_BACKEND_URL`) followed by `/mcp`, and the same
  `Authorization` header, in the MCP servers settings.

## TryPost

The listing connects to TryPost's own MCP server at `https://app.trypost.it/mcp/trypost`
(<https://docs.trypost.it/ai/introduction>). It answers 401 with a `Bearer` challenge. The
protected-resource metadata names `https://app.trypost.it`, which has dynamic client registration
with S256, so the user signs in through the browser and types no key. On the consent screen, the
user chooses the workspace that the connection can use. One connection works on one workspace.

TryPost Cloud needs an active subscription for MCP. A self-hosted TryPost does not.

Troubleshooting:

- The server replies 402 with "Active subscription required.": the TryPost Cloud account of the
  workspace has no active subscription. Subscribe in TryPost, then test the server again.
- The agent does not see the posts or channels that the user expects: the connection uses another
  workspace. In the MCP servers settings, select Sign out on the TryPost server, then Sign in, and
  choose the correct workspace.
- A self-hosted TryPost: add an MCP server with the address of the instance followed by
  `/mcp/trypost`, in the MCP servers settings, and select Sign in.

## Adobe Analytics

The listing connects to Adobe's own MCP server at `https://aa-mcp.adobe.io/mcp`
(<https://developer.adobe.com/analytics-mcp/docs/aa/>). It answers 401 with a `Bearer` challenge. The
authorization server metadata names Adobe IMS (`ims-na1.adobelogin.com`) and has dynamic client
registration with S256, so the user signs in with an Adobe ID through the browser and types no key.
A registration with the loopback address gets the `offline_access` scope and the `refresh_token`
grant (checked 2026-11-13). A user whose Adobe ID is in more than one organization selects one at
sign-in.

The metadata does not list `offline_access` in `scopes_supported`, so OpenBot does not ask for it
(`withOfflineAccess` in `src/backend/mcp-oauth-provider.ts`). Adobe's authorize endpoint accepts the
request with or without that scope. Not confirmed with an Adobe account: whether the token answer
then has a refresh token. Without one, the user signs in again when the access token expires.

An Adobe administrator must add `MCP Read-only Access` or `MCP Full Access` to a product profile of
the user, in Admin Console > Products > Adobe Analytics > Permissions > Analytics Tools. A product
administrator always has full access. Full access adds `upsertSegment`, `upsertCalculatedMetric`,
`createDateRange` and `upsertProject`. The server has no delete tools.

Adobe's server-to-server path (`client_credentials`) is not in the listing. It needs four headers
(`Authorization`, `x-api-key`, `x-gw-ims-org-id`, `x-global-company-id`), a key flow has at most two
fields, and its access token expires, so a saved token stops working.

Customer Journey Analytics has a separate server, `https://cja-mcp.adobe.io/mcp`, with the same
sign-in. It has no listing; the user adds it in the MCP servers settings and selects Sign in.

Troubleshooting:

- The sign-in succeeds but the tools are refused: the account has no MCP permission item. Ask the
  Adobe administrator, then sign out and sign in again; Adobe says a change can take some time.
- The agent sees the wrong report suites: the connection uses another organization or login company.
  Sign out, sign in, and select the correct organization. `findCompanies` lists the login companies.

## ElevenLabs

The listing connects to ElevenLabs' hosted MCP server at `https://api.elevenlabs.io/v1/mcp`
(<https://elevenlabs.io/docs/eleven-agents/operate/hosted-mcp>). ElevenLabs deprecated its local
server. The authorization server has no client registration. It reads OpenBot's client metadata
document, `https://openbot.run/oauth/mcp-client.json`, so the user signs in through the browser and
types no key. Generated audio comes back as a short-lived download link.

The data residency servers (`api.eu.residency.elevenlabs.io`, `api.in.residency.elevenlabs.io`,
`api.sg.residency.elevenlabs.io`) use separate accounts. The user adds `https://<host>/v1/mcp` in
the server's MCP servers settings and selects Sign in.

Troubleshooting:

- The sign-in page refuses the redirect address: another program uses port 28417, so OpenBot
  listens on another port that the document does not list. Close that program and restart OpenBot.

## Sunra

The listing connects to Sunra's hosted MCP server at `https://mcp.sunra.ai`
(<https://mcp.sunra.ai/.well-known/oauth-authorization-server>). The server uses OAuth 2.1 with
dynamic client registration and client ID metadata documents, PKCE S256, refresh tokens and the
scope `mcp`, so the user signs in through the browser and types no key. The connection pays from the
Sunra workspace that the user selected at sign-in: Personal or a Team. `select_workspace` changes
it; an agent must not change it without a request from the user.

A create tool (`create_image`, `create_video`, `create_audio`, `create_model3d`) without
`auto_confirm` only stages the work and returns a quote with `estimated_credits` and a `plan_id`.
`confirm_execution`, or `auto_confirm` on the create call, spends the credits. The agent reads the
result with `get_job`.

Troubleshooting:

- "Insufficient credits": the selected workspace has too few credits. Sunra gives free daily
  credits; top-ups are only for subscribers. See <https://sunra.ai/pricing>.
- A video generation fails: video models need an active Sunra plan.

## AppSignal

The listing connects to AppSignal's own MCP server at `https://appsignal.com/api/mcp`
(<https://docs.appsignal.com/mcp.html>). It answers 401 with a `Bearer` challenge. The
authorization server (`https://appsignal.com`) has dynamic client registration with S256, so the
user signs in through the browser and types no key (checked 2026-11-14). The resource metadata asks
for `app:read app:write`.

A sign-in gives all read and write tools of the account. AppSignal's MCP token can limit the
applications and the tools, but the listing does not use it: the token is a second way in, and a
listing has one flow. A user who wants that limit adds an MCP server with the same address and an
`Authorization: Bearer <token>` header in the MCP servers settings.

Not confirmed with an AppSignal account: whether the token answer has a refresh token. Without one,
the user signs in again when the access token expires.

Troubleshooting:

- A tool returns no data: the app does not send that data to AppSignal. For example,
  `get_log_lines` is empty when the app sends no logs.

## Cloud 66

The listing connects to Cloud 66's own MCP server at `https://app.cloud66.com/mcp`
(<https://help.cloud66.com/sites/mcp/what-is-the-mcp-server/>). It answers 401 with a `Bearer`
challenge. The authorization server (`https://app.cloud66.com/mcp/oauth`) has dynamic client
registration with S256 (checked 2026-11-14). The resource metadata lists each scope, so the
authorization request asks for all of them, and the user can clear some on the consent page. Tools
outside the granted scopes are hidden. A scope cannot give more than the user's Cloud 66 role.

The access token is valid for 7 days. A second sign-in of the same client revokes the first token.
Each user can have 10 MCP sessions at a time.

To delete an application or a deployment profile, or to add a cloud, Cloud 66 sends an elicitation
over the open session. The agent shows a one-time Cloud 66 link, and the user confirms on that page
in the browser (with 2FA for a delete). Cloud 66 does not document the elicitation mode. OpenBot
shows a `form` request as a question card in the chat and declines a `url` request
(`mcpElicitationQuestions` in `src/backend/agent/prompts.ts`). Cloud 66 supports only MCP
`2025-06-18`, which has no `url` mode, so the request is probably a `form`. Not confirmed with a
Cloud 66 account. A chat in Slack, Discord or Telegram cancels the request. When the request fails,
the tool fails with "this tool requires an MCP client with elicitation support" or a decline; do
the action in the Cloud 66 dashboard. The other tools do not need it.

Troubleshooting:

- `Missing required argument: account_id`: each tool except `list_accounts` needs an account.
  Ask the agent to list the accounts first.
- `Token missing scope: <resource>:<action>`: the user cleared that permission on the consent page.
  Sign out, sign in, and select it.
- HTTP 429 when the connection opens: the user has 10 open sessions. Wait for old sessions to end.
- Deleting needs 2FA on the Cloud 66 account.

## HighLevel

The listing connects to HighLevel's MCP server at `https://services.leadconnectorhq.com/mcp` with a
Private Integration token (<https://marketplace.gohighlevel.com/docs/Authorization/PrivateIntegrationsToken/index.html>)
in `Authorization: Bearer pit-…` and the sub-account ID in a `locationId` header. Some tools take
`locationId` as an argument, and other tools have no location input.

The listing has no browser sign-in (#7595). The server's metadata lists 154 scopes, and its
authorization page refuses 8 of them ("Invalid scope(s): emails/templates.readonly, …"), so a
sign-in with the published scope list never finishes. The per-client addresses in HighLevel's guide
(`/mcp/anthropic/v2`, `/mcp/openai/v2`, `/mcp/cursor/v2`) list the same 8 scopes and refuse a client
that they do not recognize (#7753). Add a `link` flow again only when a sign-in with the published
scopes finishes.

Troubleshooting:

- A tool answers "Invalid Private Integration token": the token is wrong, was rotated, or belongs to
  another sub-account. Create a new token and connect again.
- HighLevel refuses one tool but not others: the token may not have the scope that the tool needs.
  Edit the Private Integration in HighLevel and select that scope.

## HubSpot

The listing starts HubSpot's own local server, `@hubspot/mcp-server`
(<https://www.npmjs.com/package/@hubspot/mcp-server>, MIT), through `npx`. The version is pinned
because the server can write to the CRM. To update it, review the release, change the version in
`args`, and increase the listing `version`. The server is in beta under HubSpot's Early Adopter
Program terms.

The server reads one token from `PRIVATE_APP_ACCESS_TOKEN` and sends it as a `Bearer` token to
`https://api.hubspot.com`. HubSpot stopped the creation of new legacy private apps on 2026-10-26, so
the connect dialog asks for a service key
(<https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/account-service-keys>).
Only a Super admin can create one. An existing private app token also works. Not confirmed with a
HubSpot account: that the server accepts a service key. HubSpot documents service keys for REST API
requests with a `Bearer` header, which is what the server sends.

The tools search, read, create and update CRM objects, associations and properties, create and
update notes and tasks, and read workflows. There are no delete tools. The scopes of the key limit
the objects that agents can read and change.

HubSpot's remote server, `https://mcp.hubspot.com/`, is not in the listing. Its authorization server
has no registration endpoint and no client metadata document, and its token endpoint needs a client
secret (`client_secret_post`), so the smoke refuses a `link` flow. A user who wants it creates an MCP
connector in HubSpot (Development > MCP Connectors) with the callback URL
`http://127.0.0.1:28417/mcp-auth`, adds `https://mcp.hubspot.com/` in the MCP servers settings, enters
the connector in the Sign-in app section, and selects Sign in.

Troubleshooting:

- "HubSpot access token is required": the key is empty. Connect again and paste the key.
- A tool answers 401: the key was rotated or deleted. Create a new key and connect again.
- A tool answers 403: the key does not have the scope for that object. Edit the key in HubSpot and
  add the scope.

## Tessie

The listing connects to Tessie's MCP server at `https://mcp.tessie.com`
(<https://developer.tessie.com/reference/mcp>) with a Tessie access token in
`Authorization: Bearer …`. The user creates the token in Tessie's Developer Settings
(<https://dash.tessie.com/settings/developer>). This is what Tessie's guide gives for
agents other than Claude, ChatGPT and Grok.

The listing has no browser sign-in (#9372). The authorization server
`https://auth.tessie.com` lists a registration endpoint, but it registers only the
clients that match its templates. It answers OpenBot with 400 `invalid_client_metadata`
("No dynamic client registration template matched this request."). Add a `link` flow
again only when a registration for OpenBot succeeds.

The token can read the vehicles and send commands, such as unlock and remote start.

Troubleshooting:

- Connect shows "The server answered 401": the token is wrong or was deleted. Create a
  new token and connect again.

## OpenPanel

The listing connects to OpenPanel's hosted MCP server at `https://api.openpanel.dev/mcp`
(<https://openpanel.dev/docs/mcp>) with an MCP token in `Authorization: Bearer …`. The token
is `base64(clientId:clientSecret)` of an API client. OpenPanel shows it as "MCP Token" when
the user creates a client in Settings → API Clients. The server has no browser sign-in: it
answers 401 "Missing authentication token" and has no protected-resource metadata.

Only `read` and `root` clients can sign in; OpenPanel refuses `write` clients. A `read` client
sees its one project. A `root` client sees all projects of the organization and can also
create, change and delete dashboards and reports. The server allows 60 requests per minute
for each client.

A self-hosted OpenPanel: add the MCP address of the instance with the same header in the
server's MCP servers settings. OpenBot's own instance answers at
`https://analytics.openbot.run/api/mcp`.

Troubleshooting:

- Connect shows "The server answered 401": the token is wrong, the client was deleted, or it
  is a `write` client. Copy the MCP token of a `read` or `root` client and connect again.
- The agent sees only one project: the token is from a `read` client. Use a `root` client to
  see all projects.

## Hevy

Hevy has no MCP server of its own. The listing runs the community server
`npx -y hevy-mcp@6.2.6` (<https://github.com/chrisdoc/hevy-mcp>, MIT). It has read,
create and update tools for workouts, routines, exercise templates and body measurements,
and no delete tools, because the Hevy API has none. The listing names one version because a
third party publishes the package and it gets write access to the user's training log.
Move it only in a reviewed commit, after you check that the release keeps `HEVY_API_KEY` and
`HEVY_MCP_TELEMETRY`.

The user types the API key of their Hevy account, and OpenBot gives it to the server as
`HEVY_API_KEY`. The Hevy API, and so the key, needs Hevy Pro.

The published package sends errors to the author's Sentry project and tool metrics to the
author's collector by default. The listing sets `HEVY_MCP_TELEMETRY=0`, so the server sends
nothing to them.

The author also runs the server at `https://mcp.hevy-mcp.dev/mcp`. The listing does not use
it: that Worker would get the key and the training log in transit.

Troubleshooting:

- The server stops at start with "HEVY_API_KEY is invalid or expired": the key is wrong or
  the Pro plan ended. Create a key again at <https://hevy.com/settings?developer> and connect
  the app again.

## Outer

The listing connects to Outer's own MCP server at `https://outer.now/mcp`. It answers
`initialize`, `tools/list` and its `docs` tool with no credential, so clients can see its tools.
Each account tool answers 401 with a `Bearer` challenge. OpenBot reads the protected-resource
metadata at `https://outer.now/.well-known/oauth-protected-resource/mcp`, which names
`https://outer.now`. That server has dynamic client registration with S256, so the user signs in
through the browser and types no key.

The agent works only on the apps of the signed-in Outer account, with the same rights as that
account. It can also delete apps, restore a database from a backup, set app secrets and custom
domains, and add collaborators by email. Outer marks logs, database rows and diffs that can hold
visitor text as untrusted.
