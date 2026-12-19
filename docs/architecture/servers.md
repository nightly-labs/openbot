# Servers, storage, and billing

## Storage and files

Three surfaces show what a host keeps on disk: Server Settings > Storage (scope `host`), Agent
settings > Files (scope `agent`) and the chat Files panel (scope `conversation`). They share
`src/renderer/src/features/files/storage-usage.ts`, which names the server explicitly, because Server
Settings can be open for a server that is not the selected one.

`src/backend/storage-usage.ts` owns the scan and has no Electron imports. Sent and generated files
come from the mailbox state in memory, with their chat from paged read-only queries in
`database/storage-usage-queries.ts`; a file's status comes from `lstat`, not from
`resolveAttachment`, which hashes the file. Workspaces, shared files, downloads, caches, logs and
runtimes are measured by a bounded walk: `lstat`, no symlinks followed, a stop at 100,000 entries,
and a yield between pages, because `DatabaseSync` and the walk run on the main thread. A result is
cached for 60 seconds per scope, a scan in progress is shared, and a delete, clear or agent delete
drops the cache. Lists stop at `STORAGE_LIMITS` and set `truncated`; the breakdown still counts
every byte.

A delete does not change the schema. `MailboxStore.deleteStoredFile` sets `deletedAt` on the stored
attachment, persists, and queues the file path, not the transfer folder, in the file-deletion outbox.
It keeps a path that another live record uses, and it deletes only a real path under the Transfers
folder. `resolveAttachment` then returns null, so a file card shows "File not found" and a generated image
shows its unavailable state. An older app ignores the field. Clear removes the remote-server caches and the `logs/remote`,
`logs/update`, `logs/providers`, `logs/agents` and `logs/main` files; it does not enter `logs/remote/transfers`. Runtimes are read-only.

`storage:*` IPC reaches the local service or a joined server. The optional `storage-v1` capability
exposes `POST /v1/storage/usage`, `/v1/storage/delete-file` and `/v1/storage/clear` with the frozen
codec in `team-protocol/storage-v1.ts`. The host advertises it only when its storage service
exists. Every member reads usage; delete and clear need an owner or admin (`requireAdmin`), and the
renderer hides those controls from a member. The wire carries no absolute paths, and workspace and
download files travel only as category totals. A host without the capability reads as null, and the
surface asks for an update; a change is refused before any request. The desktop Library page and
the phone Library (the server drawer) read the same `host` scope. The file types, the type filter
and the order of both are in `@openbot/team-client/stored-files`.

The optional `storage-channel-v1` capability adds `POST /v1/storage/channel-files`
(`team-protocol/storage-channel-v1.ts`), with `channelId` and an optional `force`. It answers the file
rows of the `channel` scope: the files of that channel's messages, with the message that carries each
one. Every member who sees the channel can read them, as the channel routes decide; a channel that the
member cannot see, or that the host does not have, gets 404. A delete stays on
`/v1/storage/delete-file`, for an owner or an admin. The channel Files pane is shown only on a host
with the capability.

The optional `storage-disk-v1` capability adds `POST /v1/storage/disk` (`team-protocol/storage-disk-v1.ts`).
It answers the free and total bytes of the disk that holds the host data, from one `statfs` call
with no scan, so it is a passive route. Every member can read it. The sidebar storage card
(`features/sidebar/storage-card.ts`) reads it for an owner or admin of the selected server, at
start, every five minutes, and when Server settings closes. Under 10% free (at most 5 GB) the card
says "Storage almost full" and can be closed until the next level; under 2% free (at most 1 GB) it
is red and cannot be closed. "Free up space" opens Server settings › Storage. A host without the
capability shows no card.

The optional `storage-user-files-v1` capability (`team-protocol/storage-user-files-v1.ts`, protocol 9
only) adds `POST /v1/storage/user-files`. It answers the same free and total bytes, plus `userBytes`:
the bytes that the home folder and the temporary folders of the server's user use on that disk. The
frozen `storage-disk-v1` reply cannot get a new field, so this is a new route. Only a hosted server
measures it (`src/backend/user-files-bytes.ts`, `nice -n 19 du -s -x -c`), at most each 10 minutes,
in the background after the first value. It is null on another host, and on a machine with Docker,
because `du` cannot read the Docker folder. The clients count the plan storage that is left
(`hostedPlanDisk` in `@openbot/contracts/hosted-servers`) from `userBytes`. When it is null or the
host does not have the capability, they subtract `HOSTED_SERVER_BASE_IMAGE_GB` for the system, which
is correct only for a boat sandbox. Every member can read it. The desktop, the web client and mobile
prefer this route and use `storage-disk-v1` with an older host.

The optional `library-folders-v1` capability (`team-protocol/library-folders-v1.ts`, protocol 9 only)
adds `POST /v1/library-folders` and `POST /v1/library-folders/actions` for the folders of the Library
page. Each agent has folders for its files, five levels in all, and a file is in one folder of its
agent or in none. The folders are a layout over the stored files: a change moves, copies and deletes
no file. The host keeps them in `openbot-library-folders-v1.json` in its user data
(`src/backend/library-folders-store.ts`), and `src/main/library-folders-service.ts` applies each change
for the `storage:getLibraryFolders` and `storage:changeLibraryFolders` IPC of this computer and for the
route, so a joined server uses the same rules. The service reads the agent of a file from the `host`
scan, and scans one more time when the kept scan result does not have the file. Every member reads
the folders of each agent that they can see. A member changes the folders of an agent only with `chat`
access to it, and gets 403 without it; an owner or an admin changes all folders. A member gets no folder of an agent that they cannot see or that the host no longer
has, and no file that is in one, as in `storage-v1`. An action that names an agent that they cannot see, a folder of one or a file in
one gets 404. A refused change is 404 for
an agent, a folder or a file that the host does not have, and 400 for each other rule. Each route
answers the full snapshot that the member can see. `library-folders-v1` has no event; see
[Library folder events](#library-folder-events). The read is a passive route. A deleted agent loses its folders, and a file that an owner or
admin deletes leaves its folder. A host without the capability reads as null, and a change is refused
before any request. The instance transfer does not carry the folders.

The optional `dashboard-v1` capability (`team-protocol/dashboard-v1.ts`, protocol 10 only) adds
`POST /v1/dashboard` and `POST /v1/dashboard/actions` for the Dashboard, one grid of cards for each
host. Only agents add cards and change their content, with the deferred `openbot.dashboard` tool. Users
move, resize and remove cards. The host keeps the cards in `openbot-dashboard-v1.json` in its user
data (`src/backend/dashboard-store.ts`), and `src/main/dashboard-service.ts` applies each change for
the `storage:getDashboard` and `storage:changeDashboard` IPC of this computer and for the route.
Every member reads the cards of each agent that they can see. A member changes a card only with `chat`
access to its agent. A card of an agent that they cannot see, or that the host does not have, gets
404; each other refused change is 400. Each route answers the full snapshot that the member can see.
The same capability sends the `dashboard-changed` event with the number of cards that the member can see.
The desktop and web clients use the saved pin choice for the Dashboard button. The button is pinned
by default. The page rail needs no card data. The Dashboard reads the snapshot when it opens.
The read is a passive route. A deleted agent loses its cards. A host without the capability reads as
null, and a change is refused before any request. The instance transfer does not carry the cards.

With the optional `dashboard-refresh-v1` capability, `POST /v1/dashboard/refresh` and
`storage:refreshDashboardCard` accept only `{ cardId }`. The member needs at least `chat` access to
the agent. For a card without a command, the host returns `{ ok: true, card }`. This read keeps
the card time and Dashboard revision. The client applies the reply only if the card is still
the one it requested. For a card with a command, the host runs it and returns `{ ok }`.
The command stays on the host.
Requests for the same card share a running command. At most two Dashboard commands run at once,
including automatic updates. A failure keeps the last value. The usual `dashboard-changed` event
reports a change. Refresh never calls the agent. The card menu has a separate action to ask
the agent for an update.

The optional `custom-widgets-v1` capability (`team-protocol/custom-widgets-v1.ts`, protocol 10 only)
adds `POST /v1/custom-widgets` and `POST /v1/custom-widgets/actions` for the custom Home Screen
widgets of the phone app. Only agents make widgets and change their values, with the
`openbot.home_screen_widget` tool. A widget has a name, an accent name and a body: one fixed layout
(`number`, `progress`, `list` or `text`) with short values, or a `design`
(`packages/contracts/src/custom-widget-design.ts`). A design is a small tree of stacks, text with a
system text style, dates, icons, shapes, charts, progress and pictures for each size: small, medium,
large and tall extra large (iPhone with iOS 27 and Android), with a background color, gradient or
picture, and named values that a routine
changes with the `values` action. The host decodes each design and checks it before it saves it:
every value and picture that the tree names exists, text contrast against the background behind it,
and that the fixed content fits each size inside the system margins. The phone draws the tree with
WidgetKit on iOS and Glance on Android, and draws on Android as pictures what Glance cannot draw.
The host keeps the pictures in `custom-widgets/<widgetId>/` in its user data; `POST
/v1/custom-widgets/picture` sends one, with its hash, so the phone downloads it only when it changes. An agent makes a
widget only in its own chat, and the people who sent the messages of that turn own it. A routine of
the agent can change its values. The host keeps the widgets in `openbot-custom-widgets-v1.json` in its
user data (`src/backend/custom-widget-store.ts`). A member reads and changes only the widgets that
they own, of agents that they can see; other widgets get 404. Users rename and remove widgets. The
same capability sends the `custom-widgets-changed` event, with no data. A deleted agent loses its
widgets. The instance transfer does not carry the widgets.

A design widget can also have a `refresh` that keeps its values current with no model turn
(`src/backend/custom-widget-refresher.ts`). A `command` refresh is a shell command that the agent
writes, such as a script in its workspace. The host runs it in the agent's workspace folder, like a
Dashboard refresh command, every `everyMinutes` (15 minutes to 1 day) while it is on, and when the
owner or the agent asks for an update. The last output line is `{"values": {...}}`; the host checks
the values with the same rules as the `values` action. A failed run keeps the last values and saves
the failure kind and time on the widget. The command stays on the host: clients get only `on`,
`everyMinutes` and the last result. A `health` refresh names an Apple Health total, the number of
days and the value keys to fill. The iPhone reads Apple Health itself, keeps the values on the
phone, and merges them into the widget there; the host never gets them. The owner turns a refresh
on or off and changes its interval with the `autoRefresh` action, and asks for an update with the
`refresh` action. A design icon with `action: "refresh"` is a refresh button on the Home Screen: it
opens `openbot://widget/refresh`, and the app updates that widget. A small iPhone widget has one tap
target, so a tap on it updates it when its design has a refresh button.

A number card (`stat`) can also have a `change` (text, direction and tone), a `trend` (2 to 60
values) or a `progress` (value, max, and the `bar` or `ring` shape), and a `numbers`
card shows 2 to 4 values with labels side by side. Older clients refuse unknown keys, so the host
sends these forms only to a client that has the optional `dashboard-number-forms-v1` capability. To
other clients, `dashboardCardWithPlainNumbers` (`ipc-dashboard.ts`) changes each card to a plain
value and caption.

A trend can have a `sparkline` with a variant (`area`, `line` or `bar`), one label per point, a unit
and a decimal count. Supply at least one setting. A new card with these settings uses one grid cell
by default. A trend without settings keeps the two-column default. An update keeps the existing size.
A client with `dashboard-number-forms-v1` also
needs `dashboard-sparkline-v1` to receive these settings. Without it, the host sends the original trend
and omits the settings. The file uses version 3 for these settings, version 2 for other number forms
and version 1 for plain cards. Older apps keep a file with a newer version intact. A refresh command
returns the full number form in one JSON object with `number` or `numbers`. The value text of the
desktop card scales with the card size.

The optional `dashboard-pages-v1` capability (`team-protocol/dashboard-pages-v1.ts`, protocol 10 only)
adds Dashboard pages: Markdown or HTML reports that agents keep. `POST /v1/dashboard/pages` lists the pages
without their Markdown, `POST /v1/dashboard/pages/read` gives one page (`{ page: null }` when the member
cannot see it), and `POST /v1/dashboard/pages/actions` removes a page, makes it the main page, or publishes it. Only agents write pages, with the
`openbot.dashboard_page` tool, and an agent changes or removes only its own pages. The host keeps the
pages in `openbot-dashboard-pages-v1.json` in its user data (`src/backend/dashboard-pages-store.ts`);
`src/main/dashboard-pages-service.ts` serves the `storage:list-dashboard-pages`,
`storage:get-dashboard-page` and `storage:change-dashboard-pages` IPC and the routes. A page can link one
routine of its agent; `nextRefreshAt` is the next run of that routine while it is active. Buttons,
questions and block edits on a page are normal chat messages to its agent, so they need no route. The
visibility and access rules, the 404 and 400 answers, the passive list and read routes, and the
removal with the agent are the same as for cards. The `dashboard-pages-changed` event carries no data.
The instance transfer does not carry the pages. An agent names a page in a reply with a Markdown link
`[Title](dashboard:<pageId>)` (the tool results give it as `chatLink`). The chat shows it as a chip that
opens the page; it is not a chat tag, so the protocol adapters do not change it, and an older client or
the phone shows only the title.

The `publish` action makes a page public as a hosted site (`src/main/dashboard-page-publisher.ts`). Only
an owner or admin can publish, and only when the host is signed in to OpenBot; otherwise the route
answers 403 or 409. The list sets `canPublish` for such a member. A Markdown page becomes one static
HTML file with no scripts (`src/main/dashboard-page-static.ts`); an HTML page goes as it is. Both pass
through `redactSecrets`. The host uploads the file with `HostedSiteDesktopService` and keeps the site ID
and content hash in the page. The public link is `https://openbot.run/artifacts/<label>`, where `<label>`
is the first label of the site hostname. The account route
(`apps/auth-api/src/routes/artifacts/$label.tsx`) sends a temporary redirect to the report on its
own `openbot.site` origin. The host name comes from the validated label and the site domain.
The upload description is supplied by the publisher. The `DASHBOARD_ARTIFACT_DESCRIPTION` marker
filters the lookup but cannot establish trust. The account page never embeds the uploaded HTML.
Missing or unrelated sites return 404. Removed, blocked and expired reports return 410.
A change to a published page does not upload it
again: the host records the page `updatedAt` of each publish in `published.pageUpdatedAt`, and the list
and the read routes set `publicOutdated: true` while the page has changed since then. A new `publish`
with no `password` field ("Update public page" in the page options) replaces the same site and keeps the
protection. The host checks `expectedUpdatedAt` and `expectedPublishedAt` under the publication lock.
It returns 409 if the page or its public copy changed. A client sends `expectedPublishedAt: null`
when there is no active public copy. A matching content hash avoids a new upload. An older publication without the
`expiresAt` field needs one explicit update to register the report. An expired link disappears
from reads. The next publication creates a new site. An omitted password keeps the previous
protection. The publication dialog asks for a new password or confirmation of public access.

Any member with permission to change a page can stop publication. The host serializes publication,
withdrawal and removal. It deletes the site before it removes the private page. If the site deletion
fails, the user can try again. A deletion through the host's site settings also clears the link.
Agent removal saves outstanding site IDs in `pendingDeletes` in the same file write that removes
the pages. The host retries these deletions at startup, at sign-in and on page changes.

The `dashboard_page` tool also has `show`, `publish` and `unpublish`. `show` posts a
`dashboard-page:shown:<pageId>` card in the agent's own chat for a visible page. The tool uses
the access of all requesters, including for delegated work. Channels and external chats have no
access. An agent can publish or withdraw only its own pages. Publication requires a signed-in host
and a direct request from an owner or admin. A routine can edit a private page. It cannot publish.
The agent uses the normal approval process for publication, withdrawal and page deletion. A
password in chat stays in the tool trace. The host excludes it from logs and approval text.

A `publish` action can have a `password` (8 to 128 characters after NFC): a text sets a new password,
`null` removes it, and no field keeps the current one. A password on another action gets 400. The host
derives a key with PBKDF2-SHA256 (600,000 iterations, 16-byte salt) and encrypts the page with
AES-256-GCM (`src/main/dashboard-page-protection.ts`). It uploads an unlock page with the encrypted
page, the salt, the IV and its texts in all translated languages; the visitor's browser derives the
same key with WebCrypto and writes the decrypted page into the document. The site title is "Protected
page". The page keeps `published.access` (`salt`, `key`) on the host only; the list and the read routes
give only `protected: true`. The content hash includes the salt, so a new password uploads the page
again, and an update with no password field keeps the key with a new IV.

The [chart skill](../../resources/managed-skills/openbot-charts/SKILL.md) gives agents the same
chart format for chat, Dashboard cards and Markdown reports. A card stores the lines inside the
fence. The Team API sends this source unchanged. The optional display settings go before the CSV
header. Their values have no commas, so an older reader skips the settings and draws the base
chart with the same data. The reader uses a setting only when the chart and its columns support it.
A waterfall uses the signed change or absolute balance on each row. A box plot needs five ordered
values. A forecast starts after the last observed row. The row label must be unique.

The [chart generation check](../../scripts/chart-generation-e2e.ts) installs the skill, runs its
examples through the Dashboard tool, reads the cards through the Team API and saves a local copy
of a public report. Run `bun scripts/chart-generation-e2e.ts`. Published Markdown reports use
static SVG and tables. They show the forecast period and references in text. On a small screen
or for a chart with no static drawing, the report shows the data table.

On desktop and web, a Dashboard card or report draws a chart when it first comes into view.
It keeps the chart and its selected range when the user scrolls away. Charts in cards and
Markdown reports have a Data table button. A chart with more than 50 rows shows 50 at a time and omits the duplicate
hidden table. The host still sends the full chart. Table and range changes stay on the client.
When a full-window page covers a chat with chart previews, the renderer hides the chat but
keeps its layout. This preserves the scroll position. Skipping layout with `content-visibility`
could stop the Electron renderer during a resize. The [chat chart check](../../scripts/chat-chart-e2e.ts)
opens the Dashboard from a chart, returns to chat and repeats the switch at a narrow width.
See the [Dashboard benchmark](../development-checks.md#dashboard-and-chart-checks).

Mobile shows the Dashboard as a drawer tool (`apps/mobile/src/features/dashboard/`). As for Library,
the row always shows; on a host without the capability the screen says that the server needs an update.
The search shortcut shows only when the host has the capability. The screen shows the cards in one
column, with two number cards in a row when neither has a trend. A long press lifts a card: all cards collapse to one row with their title, the user drags the row to a new place, and the drop sends a
`move` action. Moving, removing a card and "Ask the agent to
update" show only with more than `view` access. The phone draws each chart card with the desktop
`@openbot/charts` code in a WebView, so all chart types look the same as on the computer.
`scripts/build-mobile-chart-view.ts` bundles `packages/charts/mobile-view/` into one HTML document
with all CSS, JavaScript, the Inter font and the chart text of each language, and writes it to
`chart-view-document.generated.ts`. The page has a Content Security Policy that permits no network
request, and the WebView opens no link. The page reports its content height, so a legend below a chart
is not cut. A touch does not end the hover state of a chart: a tap shows the tooltip of that point and
keeps it until the next tap, a scroll, or a tap in another chart. The `check` CI job fails when the generated document is out of
date; run `bun run mobile:build:chart-view` after a change to the charts, their text, the brand tokens
or the shared UI styles. `bun run test:mobile-chart-view` draws each chart type in Chrome.
The chat uses the same view (`apps/mobile/src/shared/components/chart-view.tsx`) for a closed chart
block in a message, with the title and an open button above the chart and the table copy actions below
it. The open button shows the chart on the full-screen preview page, with Preview and Code views, as for
HTML and Mermaid blocks. A chart block inside a bubble, a list or a quote, and in other surfaces that
use the chat Markdown, shows as its title and a table.

The optional `machine-resources-v1` capability (`team-protocol/machine-resources-v1.ts`) adds the
machine part at the top of Server settings › Storage, for an owner or admin only. `POST
/v1/admin/host/machine/metrics` answers the disk, memory and CPU use of the machine that runs the
host (`src/main/machine-metrics.ts`), as the server can use it. The disk is the one that holds the
data folder, counted as `df` counts it: space that ext4 keeps for root is neither used nor free. In
a Docker container that is the disk of the Docker host, which all its containers share; Docker sets
no disk limit per container. Memory counts what programs can still use: `MemAvailable` and the
cgroup limit on Linux, Activity Monitor's "Memory Used" from `vm_stat` on macOS, and free memory on
Windows. CPU is the use since the reading before. When main's cgroup has a CPU limit (`cpu.max`,
such as `docker run --cpus`), it is the cgroup's `usage_usec` against that limit, and the core count
is the limit; otherwise it is the use of all cores of the machine. The panel reads it each minute
while it is open; the read routes are passive. `.../machine/alerts` and `.../alerts/update` read and
set one level per metric (50–99%) and the owner or admin who gets the alert, in
`openbot-machine-alerts-v1.json` (`src/main/machine-alerts.ts`). With no member set, or when that
member is no longer an admin, the owner gets it. The host checks the machine once a minute. A metric
at or above its level alerts once, and again each day while it stays there; CPU must stay above for
five readings. The alert ends when the use goes 5 points below the level. The host sends the
`machine-alert` event only to the event sockets of that member, and again to each device of theirs
that connects while the alert is in force; the desktop shows each alert id once, as a notification.
When the host is a desktop app and its owner gets the alert, that app shows it directly. For an
owner or admin of the selected server, the sidebar machine card (`features/sidebar/machine-card.ts`)
reads the use and the levels at start, every five minutes, and when Server settings closes. It shows
the metric furthest above its level in place of the storage card, which then does not show; far
above the level (95%, or 10 points above a higher level) it is red and cannot be closed. A closed card
stays closed for that metric and level until the use goes below every level.

### Hosted sites per server

A hosted site belongs to the server that published it (`hosted_sites.server_id`, D1 `0024`). The user
stays the accountable owner, for abuse reports, blocks and account deletion. The desktop sends
`OpenBot-Host-Id` and `OpenBot-Host-Token` (the machine token of `/v2/remote/hosts/register`) on each
`/v1/sites` request when it is a registered server. The Worker checks the hash and that the host owner
is the request user; a wrong token is refused with 401, never counted as unlinked. A server with a
custom limit (see below) or an entitled plan (`siteLimitForPlan`: Starter 3, Standard 10, Pro 50) has its
own active-site limit. The other servers of the account share one pool: 3 sites for each user of an
entitled license (`LICENSE_SITES_PER_USER`), else 1 (`HOSTED_SITE_SHARED_FREE_LIMIT`). The pool is for
the account, not for each server, so more self-hosted servers do not give more sites. An account has at
most 300 active sites on its pool and plan servers (`HOSTED_SITE_LIMITS.accountSites`); sites on a
custom-limit server do not count, so staff can lift the cap for one customer with a custom row. A
license that lapses gives the free pool again and deletes nothing. A request with no server headers creates only into the account's
unlinked bucket (limit 1, `server_id IS NULL`); with no `?scope=unlinked`, it still lists and deletes every site of the account,
the released meaning of `/v1/sites`. Replace and delete in a server scope refuse a site of another
bucket with 409 `site_other_server`. Every slot count is one SQL condition (`bucketHasRoomSql`,
`holdsSiteSlotSql`) inside the insert or update that creates or activates the site, so two requests
cannot take the same last slot, and each count reads the `hosted_sites_owner_status` index. A server's
list returns its own sites as `used`, and as `limit` the sites it can have now: its own sites plus the
free slots of its bucket and of the account cap. This keeps the meaning of the frozen `hosted-sites-v1`
list. The optional `limitReason` tells why that limit can be lower than the bucket's own limit:
`shared` for a server in the shared pool, `account` when the account cap is full. The desktop uses it
only for the text of a `site_limit` error; the Team API list does not send it. A server that adopts unlinked sites at registration takes only the free slots of its bucket.
A downgrade deletes nothing: a server above its limit cannot
create a site, but it can replace one, and the extra sites end at their expiry. Removing a server moves its sites to the owner's unlinked bucket, so the owner's desktop can still delete them. A registered server updates a site that it published before registration in the unlinked scope.

A row in the D1 table `server_site_limits` (`0048`) replaces the plan's site limit for one server, such
as an enterprise customer's, from 1 to 1000. It has the rules of `server_member_limits` (see
[hosted servers](../hosted-servers.md)): the row names the owner account and applies only while that
account owns the server, it stays when the owner registers the host again, and it stops when the
account is deleted. The unlinked bucket has no custom limit. No route writes the row; add, change or
delete it by hand (`openbot-auth-test` for the test Worker):

```sh
bunx wrangler d1 execute openbot-auth --cwd apps/auth-api --remote --command \
  "INSERT INTO server_site_limits(server_id, owner_user_id, site_limit, created_at, updated_at)
   SELECT host_id, owner_user_id, 200, unixepoch() * 1000, unixepoch() * 1000
     FROM remote_hosts WHERE host_id = '<server id>'
   ON CONFLICT(server_id) DO UPDATE SET owner_user_id = excluded.owner_user_id,
     site_limit = excluded.site_limit, updated_at = excluded.updated_at"
```

For a hosted server that has not published its host, read the owner from `hosted_servers`. Delete the
row to go back to the plan's limit. A lower limit deletes no site, as a downgrade does. Clients see the
new limit in the next `GET /v1/sites`.

`hostedSites.list` and `hostedSites.delete` IPC are server-scoped; publish and replace stay local. The
optional `hosted-sites-v1` capability exposes `POST /v1/hosted-sites/list` for every member and
`POST /v1/hosted-sites/delete` for an owner or admin, with the frozen codec in
`team-protocol/hosted-sites-v1.ts`. The host answers with its own account and credential, and only with the server's own sites: the owner's unlinked sites never reach a member, and the Team API has no fallback to delete one. Sites are
managed in Server settings > Sites, on the desktop and in the browser.

### Leaving a server

Leaving a joined server has the same effect as an admin removal: the membership and every session of
it end, on all of the member's devices. On WebRTC, the account service revokes the membership, as it
does for the owner's removal. On HTTP, `member-leave-v1` adds a bodyless `POST /v1/team/leave`, which
runs the steps of the admin `DELETE /v1/team/members/:id` for the caller; the owner is refused. A host
without the capability answers 404, so the client only logs out: that token stops working, and the
membership stays for an admin to remove. Either way the client removes the server, also when the host
does not answer.

### New chat

`context-reset-v1` adds `POST /v1/agent-context/clear` with `{ agentId }`. Any member who can see the
agent can send it. The host writes a system message with `itemType: "context-reset"` to the agent's own
thread and ends that thread's provider sessions. The thread, its messages and the agent do not change.
The next provider session gets a handoff of only the messages after the last marker. The host refuses
the request while a turn runs or a message waits in the queue. A client without the capability shows
the marker as its text. Channel execution threads are not reset.

### Compact now

`context-compact-v1` adds `POST /v1/agent-context/compact` with `{ agentId }` and
`POST /v1/agent-context/compact-task` with `{ agentId, taskId }`. Any member who can send the agent a
message can send them. The host asks the provider to compact the session of the agent's own chat or of
one open task, as "Compact now" on the host does; the messages stay. The answer is empty. The host
refuses with 409 while a turn runs or a message waits, or when the provider cannot compact the session.
The progress and the result arrive in the `compaction` of `context-usage-v1`. Protocol 9 only. The web
client shows no context meter, so it does not use the capability.

### Delete history and channel context

`chat-history-v1` (`team-protocol/chat-history-v1.ts`) adds `POST /v1/agent-history/delete` with
`{ agentId }`, and `POST /v1/channels/context/clear`, `/v1/channels/context/compact` and
`/v1/channels/history/delete` with `{ channelId }`. They run the same host operations as "Delete
history" in agent settings, and "New conversation", "Compact now" and "Delete history" in channel
settings. A member with manage access to the agent deletes its history. A member who sees a channel
starts a new conversation or compacts it; only an owner or admin deletes the channel history, and the
desktop hides that row from a member. A host without the capability does not show the rows. Protocol
9 only.

`channel-compact-availability-v1` adds `POST /v1/channels/context/compact-availability` with
`{ channelId }`. The host answers `{ available }`: false when no member of the channel can compact on
request, for example when all members use Claude Code or a custom ACP agent, which compact by
themselves. The desktop, the web client and mobile then hide "Compact context" in the channel
settings. A client of a host without the capability shows the row as before. Protocol 10 only.

### Workspace folders

`workspace-directory-v1` adds `POST /v1/workspace-directory` with `{ agentId, path }`. Any member who
can see the agent can send it, as with `GET /v1/workspace-files`. The host answers the folder entries
(name, path, kind, size, modification time), at most 500, directories first. The path must stay inside
the agent workspace; a symbolic link that leaves it is not listed. `GET /v1/workspace-files` keeps the same
limit for a member. An owner or admin reads a file as the local desktop user does: also outside the
workspace when the agent has no workspace limit, so a phone can open a file that an agent wrote to
`~/Desktop`. A missing path answers 404 with a
message that names the path and the workspace. A client without the capability shows the file preview
error. The desktop lists a local folder without the containment when the agent has no workspace limit.

### Conversation files

`conversation-file-search-v1` adds `POST /v1/conversation-files/search` with `{ query, cursor, limit? }`.
Any member can send it. The host answers the files of agent chat messages whose name contains the
query, newest first, with the agent, the message, the time and the attachment summary. An empty query
lists the newest files. A page has at most 100 results (50 when `limit` is absent), and `nextCursor`
gets the next page. Channel threads and the files of an agent hidden from the client are not listed.
The capability is advertised only to protocol 7 clients. An older host answers 404, so a client
sends the request only when the host advertises the capability.

### Side questions

`side-question-v1` adds `POST /v1/side-questions/ask` with `{ agentId, question, earlier }` and answers
`{ answer }`. Any member who can see the agent can send it. The host answers with the agent's provider
and model, from the agent's profile and the end of its chat, with no tools. The question and the
answer do not go into the chat, and the host keeps nothing, so `earlier` carries at most 20 earlier
questions and answers of the side question. An earlier answer has at most 32,000 characters. A
failed generation, such as a busy provider or a usage limit, answers 409 with a sentence for the
member. The capability is advertised only to protocol 7
clients. The desktop on a joined server and the web client show the side question only when the host
advertises it.

`side-question-threads-v1` (protocol 10) adds an optional `taskId` to the same request. The host then
answers from the end of that side thread, not from the agent's chat, and answers 409 when the agent has
no such thread. A host without the capability drops the field and reads the chat, so a client sends
`taskId` only when the host advertises it. Without it, the desktop and the web client hide the side
question actions in a side thread. A question pane that is already open there shows the chat's side
question.

### Live voice

`voice-agent-prepare-v1` lets the desktop and phone load an idle Codex chat when a voice
conversation starts with speech recognition on the client. The client sends
`POST /v1/voice/prepare-agent` with `{ agentId }` only if the host offers this capability.
The host checks chat access. It can resume an existing chat on a running Codex client.
This request sends no audio or transcript and starts no turn. The client can record the
question while the chat loads. The normal message path still handles each complete question.
On an older host, the client skips this request. The web client uses live voice instead.

`live-voice-v1` (`team-protocol/live-voice-v1.ts`) lets a member talk to an agent of the host by Codex
live voice. `POST /v1/live-voice/start` takes `{ agentId, sdp, voice? }`: the client's WebRTC offer of
one audio track and the `oai-events` data channel. The host starts a Codex process with its own Codex
sign-in, or the Codex account of the agent, and answers `{ sessionId, sdp }` with the answer of OpenAI.
Audio goes between the client and OpenAI, never through the host. The member must be able to chat with
the agent. Each request that the voice sends to the agent goes into the chat as the member's message.
The start needs an open event connection of the same logical session, or it answers 409. A missing
Codex sign-in, a timeout or a refused call also answers 409 with a sentence for the member. Any other Codex failure
answers 409 with `error.voice.live.startFailed`: the next step and at most 160 characters of the
redacted reason. The host log keeps the longer redacted reason. A phone that gets 500 from an older
host shows `error.voice.live.hostFailed`.

The host starts a temporary voice thread with Codex-managed handoffs. OpenBot supplies the voice
instructions without the chat history. The voice can answer simple questions and follow-ups about
the call directly. These exchanges do not start an agent turn or create chat messages. The voice
must ask the agent for tasks, chat history, files, tools, private or current information, and any
request that names the agent as the one to answer. The host gives the agent recent lines from the
call as context. It masks secrets in the request and the context before it sends them to the agent.
Only the new request appears as the member's message.

The host sends each new `handoff_request` directly to the selected agent through the usual chat
queue. Codex also starts a short relay turn on the temporary voice thread for each handoff. The
relay only replies "Sent to the agent.", and Codex adds that reply to the handoff, so the voice
sees each delegation as answered. With client-managed handoffs (0.89.0), no delegation got a
reply, and after some minutes the voice stopped passing requests on (#31291). The spoken answer
still comes from the host through `appendSpeech`. The agent keeps its own thread, tools and
permissions.

At the first words, the host can load an idle Codex chat on its existing connection. This step
does not start an agent turn. The host waits for a handoff before it sends a request. It can use
the final transcript immediately. If the transcript is still open, the host waits up to 2 seconds
for the final words. It can send the request sooner if the words match the handoff and have not
changed for 0.5 seconds. The comparison ignores letter case, spaces and sentence endings.
The host uses the order in which the user and voice started to speak. A progress update for an
earlier request does not end a new request.

The host sends updates and answers to `thread/realtime/appendSpeech`. It asks the voice to read short
answers exactly. For longer answers the voice gives a short summary. If the quoted answer and its
label exceed 4,000 UTF-8 bytes, the host asks a separate Codex session for a summary first. This
keeps the end of the answer in the input to the summary. The full answer stays in the chat. The
host removes secrets before it requests a summary and before it sends text for speech. If the
request fails, the voice reads a short error instead of a summary.

Each member has at most one session; a new start ends the earlier one of that member, and the local
user's session stays. The host sends the `live-voice` event (transcript parts and the end) only to the
connections of that member. `POST /v1/live-voice/stop` with `{ sessionId }` stops a session of the
caller only. The host also stops it when the last event connection of the logical session that started
it closes. The host advertises this capability to clients on protocol 9 and later. The desktop
and web clients use live voice on a joined server when the host advertises it and the user turns it on
in Settings. The mobile app uses it in the voice conversation of an agent chat
when the host advertises it, the user turned on GPT live voice in Settings → Voice, and the app binary
has WebRTC (`react-native-webrtc`); otherwise the phone's own voice conversation runs. The phone sends
a voice name only when the contract lists it.

### Gemini live voice

`gemini-live-voice-v1` (`team-protocol/gemini-live-voice-v1.ts`) lets a member talk to an agent of the
host by Gemini 4 Live (`gemini-4-live`), with a Gemini API key of the host. An owner or admin saves the
key in Server Settings → Agent defaults (`/v1/admin/gemini-live-voice/key`); on the host computer it is in
Settings → Voice. The key is encrypted in `gemini-live-key.json` and never leaves the host.
`/v1/gemini-live-voice/status` tells each member if the host has a key. When the host has no key, the
desktop app uses Codex live voice or the normal voice conversation. The web client has no other voice
kind while Gemini live voice is on (its switch turns Codex live voice off), so the voice pill shows
`error.voice.geminiLive.serverKeyRequired`, which names the next step.

`POST /v1/gemini-live-voice/start` takes `{ agentId }`. The host asks Google for a one-use ephemeral
token (`POST /v1beta/auth_tokens`, 1 minute to start, 30 minutes to talk) with the setup locked in it:
the model, the relay instructions with the agent's name, and the `ask_agent` tool (`NON_BLOCKING`). It
answers `{ sessionId, token, setup }`. The client opens the Live API WebSocket
(`BidiGenerateContentConstrained`) with the token, sends the setup, streams 16 kHz PCM from the
microphone and plays the 24 kHz PCM answer. Audio goes between the client and Google, never through
the host. The desktop CSP allows only `wss://generativelanguage.googleapis.com` for it. The client
resumes the session with the resumption handle when Google closes the connection, up to 3 times.

When the model calls `ask_agent`, the client sends `POST /v1/gemini-live-voice/ask` with
`{ sessionId, callId, request, heard }`, where `heard` holds the transcript lines since the last
request. The host sends the request to the agent as the member's message, as Codex live voice does.
When the delivery settles, the host sends the redacted answer in the `gemini-live-voice` event
(`kind: "answer"`) to that member only, and the client gives it to the model as the tool response
(`WHEN_IDLE`). A long answer starts with `[long answer]`, and the model says a short summary. The same
request again while the first waits gets the same answer and is not sent again.

Each member has at most one session; a new start ends the earlier one. The start needs an open event
connection of the same logical session, or it answers 409. A missing key, a key that Google refuses,
a rate limit and an unreachable Google answer 409 with a sentence for the member. The host stops the
session when the member stops it, loses chat access, or closes the last event connection of the
logical session. The mobile app does not use it.

### Dictation for a member

`voice-transcription-v1` (`team-protocol/voice-transcription-v1.ts`) lets any member have the host turn
a short recording into text. `POST /v1/voice/transcribe` takes the raw body (over WebRTC, a file upload):
a WAV file of 16 kHz mono 16-bit PCM, at most `VOICE_AUDIO_LIMITS.maximumWavBytes` (120 seconds). The
host answers `{ text }`; the text goes to no agent. The host uses its own speech recognition, as a video
transcription does (`application-services.ts`): its voice server when it dictates, else the model of
Settings → Voice when it is ready (a model on the host, or Groq with the host's key). When that model is
a local model that is not on the host, the request starts its download and answers 409
`error.voice.host.preparing`; any other missing recognizer is 409 `error.voice.host.notSetUp`. A WAV that
is not valid is 400, and a longer one is 413. The host advertises the capability to protocol 10 clients
only. The browser extension uses it for the mic of its composer; the desktop on a joined server
transcribes on its own computer, and the web client and the phone do not use it yet.

### Agent import from a joined server

`agent-import-v1` lets any member, not only an owner or admin, import a Grok Bot export into the host.
`POST /v1/agent-import/stage` takes the raw `.zip` (at most 100 MB) and answers the preview without
avatars, so the preview stays under the 2 MB WebRTC frame limit. `AgentImportService.stageUpload` writes
the file to `agent-import-uploads/` in the host's user data and keeps it under a token that only the
caller's member id can apply or discard. One member keeps one export, the host keeps four uploads at
most, and an upload nobody applies is released after 30 minutes; the folder is cleared on the first
upload after a restart. `POST /v1/agent-import/apply` takes `{ token, keys, channelKeys, timezone }` and
answers the new agents by id and name, which the client reads with the agent list. Channels are created
with the member as the actor. A member never revises a skill already in the host library: the agent
gets the existing skill and the result warns. `POST /v1/agent-import/discard` releases the token. On
desktop, main opens the dialog, reads the file and sends it (`agent-import:choose` is server-scoped);
the web client uses the browser chooser and ships the export skill in its bundle.

`agent-import-v2` (protocol 9 only) removes the 100 MB limit: the client sends the export in parts.
`POST /v1/agent-import/v2/open` takes `{ size }` and answers `{ uploadId }`; the host refuses a size
that its free disk space cannot hold (`error.import.uploadDiskSpace`). `POST /v1/agent-import/v2/chunk?upload=<id>&offset=<n>`
takes the next part, at most 8 MiB, as the raw body, and answers `{ received }`; the offset must be the
bytes the host has, so a part is never written twice or out of order. `POST /v1/agent-import/v2/stage`
takes `{ uploadId }` and answers the v1 preview; `apply` and `discard` stay the v1 routes. Every part
is far under the 100 MB WebRTC file limit, so the transport does not change. The upload holds one of the
four upload slots, the same member keeps one upload or export, and an upload that gets no part for
10 minutes is released. A complete upload has the limits of a local import (200,000 files, no byte
limit, and the free disk space check of each agent's files). Desktop main reads the file one part at a
time; the web client slices the `File`, and the phone reads parts with an `expo-file-system` file
handle. A client sends v1 to an older host, and refuses a file over 100 MB there with
`error.import.remoteZipTooLargeOldHost`.

### Instance transfer with a joined server

`instance-transfer-v1` moves a server's agents and server settings to or from an OpenBot transfer file
(see [Instance transfer](agents.md#instance-transfer)). Only an owner or admin can use it: the file holds
every agent's memories and files, and an import adds server settings. It is protocol 7 only. Every file
that crosses the connection is at most 100 MB, the size of one WebRTC file transfer; a computer's own
server keeps the 64 GB limit. `POST /v1/instance-transfer/summary` lists the agents with their counts and
no avatar address. `POST /v1/instance-transfer/export` takes `{ agentIds, includeFiles, includeSettings }`,
writes the file to `instance-transfer-uploads/` in the host's user data, sends it as an attachment and
removes it. `POST /v1/instance-transfer/stage` takes the raw `.zip` and answers the preview without
avatars, under a token that only the caller can apply or discard; an upload nobody applies is removed
after 30 minutes. `POST /v1/instance-transfer/apply` takes `{ token, keys, includeSettings, timezone }`
and answers the new agents by id and name, which the client reads with the agent list.
`POST /v1/instance-transfer/discard` releases the token. `instance-transfer-v1` export has no chat
history; the desktop export screen offers "Include chat history" only for this computer's server and
a host with `instance-transfer-chunks-v1`. On desktop, main opens both dialogs and moves
the file (`instance-transfer:*` is server-scoped). The web client does not show the Transfer section: its
downloads are limited to 10 MB.

`instance-transfer-chunks-v1` moves the same file in parts of 8 MiB (`INSTANCE_TRANSFER_CHUNK_BYTES`),
so a file can be up to the 2 GB limit of a computer's own server. It is protocol 9 only, and the
desktop app uses it when the host has both capabilities; the phone stays on `instance-transfer-v1`.
The rules for an owner or admin are the same, and each upload or export id is bound to the member
who started it: another member's id gets the same error as an id that does not exist.
`POST /v1/instance-transfer-chunks/upload/begin` takes `{ size, sha256 }`, checks the size and the free
disk space of the host (the size and 256 MiB), creates `<uploadId>.part` with mode 0600 and answers
`{ uploadId, chunkBytes, received }`. The same member with the same size and SHA-256 gets the same
upload again with the parts that the host has, so a client that failed sends only the rest. A member
has one upload: a new file ends the one before. `POST /v1/instance-transfer-chunks/upload/chunk` takes
`uploadId`, `index` and the part's `sha256` in the query and the raw part as the body, checks its length
and SHA-256 and writes it at `index * chunkBytes`. `POST /v1/instance-transfer-chunks/upload/finish`
checks that every part is there and the SHA-256 of the whole file, renames it to `.zip` and stages it
as `stage` does, with the local limits. It answers the `stage` preview; `apply` and `discard` of
`instance-transfer-v1` take its token. `POST /v1/instance-transfer-chunks/upload/abort` ends an upload.
`POST /v1/instance-transfer-chunks/export/begin` takes the `export` input with an optional
`includeHistory`, which `instance-transfer-v1` export drops, writes the file with the local
limits and answers `{ exportId, size, sha256, chunkBytes, chunks, warnings }`, where `chunks` is the
SHA-256 of each part and `warnings` is what a local export would show. `POST /v1/instance-transfer-chunks/export/chunk` takes `{ exportId, index }` and sends that
byte range as an attachment. `POST /v1/instance-transfer-chunks/export/done` removes the file. An
upload or export with no request for 30 minutes is removed. The desktop client reads and writes one
part at a time, checks each part it gets, and sends or reads a part again up to three times when the
connection fails; it does not send a part again when the host refuses it. A download appears only
when it is complete.

`instance-transfer-large-v1` raises the limit of a file that crosses the connection from 2 GB and
50,000 files (`INSTANCE_TRANSFER_CHUNKS_V1_LIMITS`) to 64 GB and 500,000 files
(`INSTANCE_TRANSFER_LIMITS`, 8,192 parts). The routes of `instance-transfer-chunks-v1` keep their
limits. It adds two routes. `POST /v1/instance-transfer-large/upload/begin` is the same as the
chunks upload begin, and `received` can have up to 8,192 indexes. `POST
/v1/instance-transfer-large/export/begin` takes the input of the full copy export begin (every field
is necessary) and its `chunks` can have up to 8,192 hashes. The other parts, the finish, the abort
and the done stay on the chunks routes. The desktop app, the web client and the phone use the new
routes when the host has the capability. With an older host, a client refuses a file over 2 GB
before it sends it (`error.import.transferHostUpdate`).

Server settings > Transfer > Copy to another server joins the two directions in one step, on the
desktop only. It shows when the user administers two or more servers with `instance-transfer-v1`,
this computer's included. `instance-transfer:copy` is scoped to the destination and takes
`{ fromServerId, agentIds }`. Main exports the agents of the source with their workspace files and
server settings and without chat history to a temporary file. As in a file export, the file also has
the channels that have a selected agent as a member and the Shared folder. Each apply adds the
channels again as new channels. Main then keeps only the settings of the copied agents in the file
(`InstanceTransferService.keepCopiedSettings`, with `@openbot/team-client/instance-transfer-copy`): the
routine flows between them, the places on their routine canvas, and the workflows with a step for one
of them or an output to one of their channels. MCP servers, custom providers and agents, sidebar
sections and shared skills stay out. It writes a new manifest and a new central directory over the old
directory, so the other entries are not copied; nothing reads the old manifest that stays in the file.
This computer's export leaves the shared skills out; a joined source server still puts them in the
file, and the new directory leaves them out. The manifest must be stored, not compressed, as every
export writes it. Each host
in the support window reads the result, so the copy needs no new capability. Main stages the file at
the destination, applies all of its agents with the settings, and removes the file. Each side uses the routes above, in parts when its host has
`instance-transfer-chunks-v1`, so a host needs no new route; a destination with only
`instance-transfer-v1` takes at most 100 MB, the Shared folder included. An agent whose name is already on the destination is
added beside it. The browser client has no copy: it connects to one host at a time.

The mobile app has the same copy in Server settings > Transfer > Copy to another server. The source
is the server of the page, and the destination is another online server that the user administers
with `instance-transfer-v1`. The phone downloads the file from the source with the export route,
keeps the same settings as the desktop (`copiedTransferUpload` in `@openbot/team-client`, which decodes
only the Base64 of the manifest and the end of the file), sends it to the destination with the upload
route, and applies all of its agents with the settings. The phone uses
only `instance-transfer-v1`, so the file is at most 100 MB. The file stays in memory on the phone and
is not written to its storage. A token that the destination keeps when the page closes before the
apply is discarded.

After a restart, the first upload or export removes old files from `instance-transfer-uploads/`,
including unfinished `.part` files and the parts of `instance-transfer-chunks-v1`, before it writes a
new file. Concurrent uploads and exports wait
for this cleanup. If cleanup fails, the operation fails; the next upload or export retries it.
Later operations keep the current process's files. Local files selected by the user are kept.

### Routine flows

`routine-flows-v1` serves the routine canvas (see [Routine flows](agents.md#routine-flows)) to older
clients in the support window. Current clients do not show the canvas and do not call these routes.
Its routes are `POST /v1/routine-flows/canvas`,
`/positions/save`, `/positions/remove`, `/links/connect`, `/links/disconnect` and `/links/update`,
with the input in the body. Any member who can see the agents can read and change a canvas, as with
the agent routine routes; it is not an admin capability. A member sees a routine only when every
agent it touches is visible, and the host answers a hidden or unknown agent, routine or link with
404. A webhook trigger's URL goes only to an owner or admin; a member reads it as null. Step input,
output and error cross with at most 4,000 characters each, and the host empties the step texts of the
routines with the oldest runs first when a canvas would pass three quarters of one WebRTC frame. The
optional event `routine-flows-changed { agentId }` names the canvas that changed; the host sends it
only to a connection with the capability and never for a hidden agent. Webhook config, secret
rotation and webhook test runs stay on `events-v1`.

`routine-flow-stop-v1` adds `POST /v1/routine-flows/runs/stop { routineId, runId }`, which stops a run
that has not ended and answers `{}`. The member needs manage access to each agent of the routine and
of the run's steps, and every one of them must be visible.

### Workflows

`workflows-v1` serves the workflow canvas (see [Workflows](agents.md#workflows)) to a joined desktop,
to the web client and to the mobile app. Its routes are `POST /v1/workflows/<name>` with the input in the body:
`list`, `get`, `create`, `rename`, `delete`, `save-graph`, `versions`, `version-graph`,
`restore-version`, `start-run`, `run-step`, `stop-step`, `stop-run`, `retry-step`, `decide`, `runs`,
`run` and `rotate-webhook-secret`. `version-graph` gives the graph of one version for the preview,
with the same filter as `get`. The contract header in `team-protocol/workflows-v1.ts` records the grant:

- A member sees a workflow only when every agent of its agent steps is visible and no model step
  names a provider that the member's protocol hides (also for the owner on a remote client). An owner or admin also sees a workflow that names a
  deleted agent, so they can fix or delete it. The host answers any other workflow, and its runs,
  steps and versions, with 404.
- A run, a single step, a stop, a retry or a decision needs the chat level for each named agent. A
  retry, a stop and a decision check the agents of the current graph and of the run's graph.
- A change, a rename, a delete, a restore or a new webhook secret needs the manage level for each
  named agent, before and after the change (403). A restore checks the graph of the version. The
  desktop shows the canvas read-only when the member does not manage each agent of the graph.
- A workflow that names no agent, such as one with only model and condition steps, needs no agent
  level. Each member who sees it can change and run it on the host's providers. This is a product
  decision: model and condition steps are open to each member who can see the workflow.
- Only an owner or admin can add an output that posts to a messaging place, or change its place
  (403 `adminRequired`); a member can keep and run one that is there.
- A step of an agent that is hidden now does not cross: the generic hidden-agent filter of the
  answer drops it.
- A webhook trigger's URL goes only to an owner or admin; a member reads it as null. Only an owner
  or admin can make a new secret.
- Step output and error cross with at most 32,000 characters each, and a run sends its newest
  2,000 steps. When a page of runs would not fit one WebRTC frame, the host empties the step texts
  of the oldest runs first, then answers 413 `tooLargeToSend`.

Node kinds, port types, statuses, run sources, trigger types and version kinds cross as open names,
so a newer host can add one. A client shows a workflow with a node kind or a port type that it does
not know as read-only (`needsNewerApp`), and keeps the node when it saves.

`workflow-presence-v1` (protocol 10, `team-protocol/workflow-presence-v1.ts`) shows the pointer and
the selected node of each other person who has the same workflow open. A client sends the control
`workflow-spot { workflowId, at, selected }` on its event socket, at most once in 50 ms, and
`workflowId: null` when it closes the workflow. The relay (`team-api/workflow-presence-relay.ts`) keeps
the spots in memory only, never in the database. It checks once, when a seat opens a workflow, that the
member can see it, with the filter of `get`. It sends `workflow-spot-changed { workflowId, memberId,
spot }` at most once in 40 ms to the seats of other members on that workflow, never to the sender's
member. A seat that opens a workflow gets the current spots first. When a seat leaves, the others get
the spot of another seat of the same member, or `spot: null`. The host user is the seat `local`.
A client sends the control only to a host with the capability: an older host closes the socket on an
unknown control, and the host closes a socket that sends it without declaring the capability (1003).
A change of agent access or of the agent list checks each open seat again, and a change of a
workflow checks the seats on it. A seat that cannot see the workflow now gets `spot: null` for each
other member and leaves the relay. The relay then drops its spots on that workflow until the seat
leaves the workflow or access changes again. Each seat has at most one access check in flight; a
check that an access change made old runs again before the seat joins.
A client sends its spot again every 10 s (`keepAliveMs`) while the workflow is open and the page is
visible. The relay sends an unchanged spot to the others again when 5 s (`keepAliveMs / 2`) passed
since its last send, and removes a spot that no message refreshed in 30 s (`staleMs`), as if the seat
left. A client also removes a member whose spot did not arrive in 30 s. A closed tab or a lost WebRTC
path can keep the event socket of a host session open, so the end of the socket alone does not remove
a cursor. A page that unloads (`pagehide`) or becomes hidden sends `workflowId: null` first, so a
closed tab leaves at once; the 30 s expiry covers a lost path or a stopped browser. When the host
stops, the relay sends `spot: null` for each open spot first.
The desktop main process merges the spots of its windows for each server: it sends only the spot of
the window that changed its spot last. When that window leaves or closes, it sends the spot of the
next window, or `workflowId: null` when no window has a workflow open.

One registry (`packages/contracts/src/ipc-workflow-nodes.ts`) lists the fields of each node kind:
which fields the host reads at run time, which take `{{name}}` values, the values that a field can
have, the values that need an admin, and the fields that hold an ID. A client also shows a workflow
as read-only when a field has a value that is not in the registry. The host asks for an admin when a
trigger type or an output target is not in the registry. The agent `edit_workflow` tool refuses a
value that is not in the registry. To add a node kind or a value, add it to the registry and keep
every released value.

`workflows-media-v1` lets the host run the `image` and `asset` nodes of `workflows-v1`. An image
step makes a picture or a video with the subscription of the model's provider and keeps it as a
generated attachment; a client fetches it through `GET /v1/attachments/:id`. An asset step names a
picture of the host by its file id. The capability adds one route,
`POST /v1/workflows/media/keep-picture { draftId }`: it keeps an attachment draft that the member
sent through `POST /v1/attachments` as a picture of the host with no owner agent, and answers
`{ fileId }`. Only a PNG, JPEG or WebP draft is kept (`refused`), and a draft that is not there
answers `missing`. Each member who can use workflows can keep a picture, as each member can send a
draft. A client without the capability does not offer image and asset steps.

`workflows-media-clips-v1` tells a client that the host also keeps an MP4 or MOV video, or an MP3,
M4A, WAV, AAC, OGG or FLAC audio file, through the same `keep-picture` route, and runs an asset node
that names one. The asset node then has `media: "video"` or `media: "audio"` and gives a `file`
edge, so an `image` step with a video model gets it as a video or audio input, and an agent or LLM
step gets it as a file. A graph with such a node has workflow format 4, so an older client opens it
read-only. A client offers clips only when the host has the capability and format 4; the phone
app keeps pictures only, because its photo picker gives no audio files, and shows a clip asset by
its name.

`workflows-sunra-v1` lets the host run an `image` node with a Sunra model of `WORKFLOW_MEDIA_MODELS`
(the ids that start with `sunra-`). The host calls the tools of Sunra's MCP server with the Sunra
sign-in of an enabled Sunra row in its Apps (`src/backend/workflows/sunra-media.ts`), and the credits
of the selected Sunra account pay for each file. The capability adds two routes.
`POST /v1/workflows/media/providers {}` answers `{ sunra }`: true while that sign-in exists. It
never sends a token or the Sunra account. Each member who can use workflows can read it. A client
shows the Sunra models only while it is true, and reads it again when its window comes to the front,
because the sign-in ends in the browser. `POST /v1/workflows/media/credits {}` answers
`{ sunra: { available, quota } | null }`: the credits that the host's Sunra sign-in can still spend.
The host reads them with Sunra's `get_balance` tool, which spends no credits. For a Sunra team
member, `available` is what is left of the member's quota and `quota` is that quota; for a personal
account, `quota` is null. It is null with no sign-in or when Sunra does not answer. Each member who
can use workflows can read it, because those members spend the same credits. The Canvas page rail
shows it as a ring, and reads it again when the window comes to the front. A client of a host
without the capability shows no Sunra models and no credits.

`workflows-higgsfield-v1` does the same for the Higgsfield models (the ids that start with
`higgsfield-`). The host calls the tools of Higgsfield's MCP server with the Higgsfield sign-in of an
enabled Higgsfield row in its Apps (`src/backend/workflows/higgsfield-media.ts`, with the parts it
shares with Sunra in `mcp-media.ts`), and the credits of that account pay for each file; the host
always sends `use_unlim: false`. The capability has its own two routes, because a frozen answer cannot
get a new field: `POST /v1/workflows/media/higgsfield/providers {}` answers `{ higgsfield }`, and
`POST /v1/workflows/media/higgsfield/credits {}` answers `{ higgsfield: { available, quota } | null }`,
read with Higgsfield's `balance` tool. `quota` is always null. The Sunra routes keep answering
`{ sunra }` only. A client of a host without the capability shows no Higgsfield models and no
Higgsfield credits. The `background` field of `workflows-media-transparent-v1` also applies to
GPT Image 2.6 and Seedream 5.0 Pro on Higgsfield. A video model that takes no reference pictures
(Wan 2.7) gets a reference picture as its first frame, or as its last frame when the first one is set.

`workflows-media-account-v1` lets an `image` node choose the account that pays for its file. The node
reads one more field, `account`: the id of one account of the model's provider, as `provider-accounts-v1`
lists them. An empty field and `default` mean the provider's own sign-in. When the host does not have
that account, the step fails with "account not found"; the host never makes the file on another
account. A Sunra model ignores the field. The capability adds no route. A client shows the accounts
in the model picker only on a host that advertises it, because an older host ignores the field.

`workflows-media-transparent-v1` lets an image step of GPT Image or Grok Imagine have a transparent
background. The node reads one more field, `background`; with `transparent` the host makes a picture
with clear pixels around the subject. Codex's image tool makes the clear pixels itself. Grok's tool
cannot, so the host asks Grok for one flat colour and removes it before it keeps the file. A video,
another model and any other value keep the model's own background. The capability adds no route. A
client shows the Background chip only on a host that advertises it, because an older host ignores
the field.

`workflows-media-size-v1` lets an image step have a size of its own. With `aspect` set to `custom`,
the node reads two more fields, `width` and `height`: whole pixels from 64 to 4096. The host asks the
model for the nearest aspect ratio it makes, at the smallest resolution that is at least the longer
side (else the largest). When the file is made, the host crops its centre to the shape of the size and
scales it to exactly `width` × `height` as a PNG, then deletes the model's file. When the host cannot
decode the file (Electron decodes PNG and JPEG, not WebP), the step keeps the model's file. A video
and a side out of range keep the model's size. The capability adds no route. A client shows Custom
in the aspect ratio menu only on a host that advertises it, because an older host reads `custom` as
the model's first aspect ratio. The same capability adds the aspect ratios `4:5` and `5:4` for an
image: the host asks the model for that ratio, and a client offers them only on a host that
advertises the capability, for the same reason. A video model without its own list of aspect ratios
does not make them.

`workflows-agent-files-v1` says that the host gives an Agent step the files of the steps that connect
to it. The host attaches each image and file input to the message for the agent, and the message
tells the agent to use them together, as given, and not to invent a substitute. The capability adds
no route. A client shows the connected pictures on the Agent card only on a host that advertises it,
because a host before v0.72.0 does not send these files to the agent. A v0.72.0 to v0.74.x host sends
them without the note and does not advertise the capability, so its Agent card shows no pictures.

`workflows-answers-v1` says that the host runs typed answers: the `answer` field of an agent, a model
step and a webhook trigger, the `check` field of a condition, and `{{name}}` in a step's text (see
[Workflows](agents.md#workflows)). The capability adds no route: the fields are text in the graph,
and a host before it keeps them but does not use them. A client shows the editors and the problems
only on a host that advertises it.

Each workflow detail has `format` and `hostFormat`; no capability marks them. `format` is the
lowest workflow format that can show the graph (`workflowGraphFormat` in
`packages/contracts/src/ipc-workflow-format.ts`). `hostFormat` is `WORKFLOW_FORMAT` of the host. The
format number goes up without a new capability. A client opens a graph read-only (`needsNewerApp`)
when its `format` is higher than the client's `WORKFLOW_FORMAT`, or when a node, edge, stroke or
size has a property that the client does not know. The Team API codec drops unknown properties, so
the format number is the protection for older clients. The host refuses a create or a save that adds
or changes a step value that it does not know (`error.workflow.unknownValue`), and keeps a value that
is already saved. A server transfer copies saved values as they are. A client shows content of a
newer format only when `hostFormat` is at least that format.

Format 2 adds the output `message` and `{{name}}` in the output title, labels and person. A host of
format 1 sends the input and keeps `{{...}}` text as it is, so a client shows the message field only
when `hostFormat` is 2 or higher, or when the field already has a value.

Format 3 adds the built-in fields of schedule, GitHub, Discord, Telegram and Slack triggers. A graph
is format 3 when a step after the trigger reads one of these names in `{{name}}` or in a check, and no
step declares that name. A host of format 2 does not give these fields, so the editor offers them,
and checks names against them, only when `hostFormat` is 3 or higher (`WorkflowAnswerScope`).

An `openbot.workflow` file holds one workflow (`packages/contracts/src/ipc-workflow-file.ts`). It has
`format`, the file `version`, the `graphFormat` of the graph, the `minAppVersion` (the version of the
app that wrote it), the title, the graph, `references`, `links` and `assets`. The id fields of the
node registry (`workflowIdFields`) decide what changes. An agent or a channel id becomes a key such as
`agent-1`, and `references` gives its name (and the agent title). A connection and its place are
cleared, and `links` names each step that needs a new link. A media account is cleared. A schedule
with no timezone gets the timezone of the host. An asset file id becomes a key such as `file-1`, and
`assets` holds the bytes as base64, at most `ATTACHMENT_LIMITS.fileBytes` for each file and
`ATTACHMENT_LIMITS.totalBytes` for all. Export refuses a file with a secret in a text field and lists
the fields; the host gives the secret test. Decode refuses an id of a host, a key with no reference,
and asset data that is not base64. It gives "update required", with the names of the steps that it
does not know, for a newer file version, a newer graph format, an unknown property or an unknown step
value. Import maps each reference to a local agent or channel (`matchWorkflowFileReferences` matches
a name, and the title when two agents have that name), and uploads the asset bytes again before it
writes the new file ids (`workflowFromFile`).

`workflows-media-catalog-v1` shows all the models of Sunra and Higgsfield that the canvas can run, not
only the models of `WORKFLOW_MEDIA_MODELS`. The host reads Sunra's `list_models` and Higgsfield's
`models_explore` with the sign-ins of its Apps, and keeps each list for ten minutes
(`src/backend/workflows/media-catalog.ts`). It drops the models that need a source video and the
models that are only tools. For each model, the host keeps a plan that stays on the host: which input
pictures it sends and how it names the choices (`sunra-catalog.ts`, `higgsfield-catalog.ts`). A
service that does not answer gives its fixed models. `POST /v1/workflows/media/catalog {}` answers
`{ models }`. `POST /v1/workflows/media/price` takes the model and the choices of a step and answers
`{ credits }`: the price of one file, from Higgsfield's `get_cost` or Sunra's `estimate_cost`. Both
only quote: they start no job and spend no credits, and the quote sends no picture. Sunra quotes a
Personal account only, so a Sunra Team sign-in gets null. The host keeps a quote for ten minutes.
Each member who can use workflows can call both routes. A step keeps its `model` field; a model id of
the live list has the same `sunra-` or `higgsfield-` form as a fixed id. A client of a host without
the capability shows the fixed models and no price. The Run button of an image step shows the price,
and the page rail shows the number of credits under the logo when the account has no quota.

`workflows-media-service-account-v1` lets a step choose which Sunra or Higgsfield account pays. Apps
can have more than one account of a service (`mcp-accounts-v1`). The accounts of a service are its
enabled, signed-in Apps rows in the order of Apps: the row of the first connect, then the accounts
that the person added (`McpGateway.serviceSignIns`). The first one is the default. The `account`
field of an image step then also applies to a Sunra or a Higgsfield model: empty or `default` is the
first account, and the id of an Apps row is that account. When the host does not have that account,
the step fails with "account not found" and the host never makes the file on another account.
`POST /v1/workflows/media/service-accounts {}` answers `{ accounts }`, each with `provider`, `id` and
`name` (null for the row of the first connect, which Apps names by the app).
`POST /v1/workflows/media/service-credits {}` answers the same list with the `credits` of each
account. Both are reads that each member who can use workflows can call; they give no token or
address. The catalog, the price and the answers of `workflows-sunra-v1` and `workflows-higgsfield-v1`
stay on the first account. The capability goes to protocol 10 peers. When a service has more than one
account, the model picker lists each one ("Higgsfield credits · Higgsfield 2"), and the page rail
shows one credits button for each account, with its name.

`workflows-media-catalog-v2` (protocol 10) adds the other settings of a model and the aspect ratios
`21:9` and `3:4`. `POST /v1/workflows/media/v2/catalog {}` answers `{ models }` as v1 does, and each
model can have `options`: a `switch` (values `off` and `on`) or a `choice`, each with its `default`. The
host reads them from the `parameters` of the service and leaves out a setting that the canvas sets
another way (prompt, pictures, aspect ratio, length, resolution, background). `POST
/v1/workflows/media/v2/price` takes the v1 request and `options`, a list of `{ name, value }`. The node
field `options` is a JSON text of an object, a name to a value; the host sends only the names and values
that the model has. The v1 routes keep their shape: the v1 catalog leaves out `options`, `21:9` and
`3:4`, and a model left with no aspect ratio. A client reads the v2 routes when the host advertises the
capability, and offers the settings and the new aspect ratios only for a model of the v2 catalog.

A v2 video model can also have `inputs`, the files that it takes (`frames`, `references`, `videos`,
`audios`), and `modes`, a list of `{ value, inputs }` for the values of its `mode` setting. The client
shows only the input ports of the chosen mode; with no mode, the host chooses it from the inputs. A
video step has one `file` input port for its video and audio references: the host gives each file its
role from its type (`video/*` or `audio/*`) and refuses another type. The v1 catalog leaves out `inputs`
and `modes`.

`workflows-step-settings-v1` reads the settings and the inputs that one step attempt ran with.
`POST /v1/workflows/step-settings { stepId }` answers `{ settings, sources }`. `settings` are the
runtime fields of the node (`runtimeFields` in `src/backend/workflows/workflow-graph.ts`), so the
label and the canvas layout are not in them. Each source names the node of an incoming edge, the
edge type, the step that the attempt read (`stepId`) and the file of an asset or image input
(`attachmentId`). A step from a release before migration 66 answers `null` for both: "not
recorded". Each member who can read the run can read its steps. A workflow that the member cannot
see answers `missing`, and a step of an agent that the member cannot see answers `stepMissing`. The fields are the node settings that the member can already read
in the graph, and no secret is in them. The answer has its own route so that the frozen
`workflows-v1` step stays as it is. The capability goes to protocol 10 peers.

`workflows-pause-v1` pauses and resumes a workflow. `POST /v1/workflows/pause { workflowId, paused }`
answers the workflow summary. A paused summary has `paused: true`; a running workflow has no
`paused` key, so a `workflows-v1` peer decodes the summary as before. A paused workflow starts no
run from a schedule, a webhook, a chat mention or a GitHub event. A manual run and a run that already
started go on. A schedule moves its plan past each occurrence while it is paused, so a resume does not
start the occurrences that it skipped. A webhook request to a paused workflow gets 202 and a receipt
with the reason `refused`. A GitHub repository of a paused workflow is not watched. Only a member who
manages the agents of the workflow can pause or resume it. With the capability, `create` also takes
`paused: true`: a duplicate makes a paused copy, so a copy never starts on its own. A
client strips `paused` from `create` when the host does not have the capability. The capability goes
to protocol 10 peers. The state is in the `paused` column of `workflows` (migration 68).

`workflows-portable-v1` exports a workflow as an `openbot.workflow` file
(`packages/contracts/src/ipc-workflow-file.ts`). `POST /v1/workflows/export { workflowId }` answers
`{ text, assets, problem }`. Only a member who manages the agents of the workflow can export it. The
host writes the file with the names of its agents and channels, not their ids, and with each asset
file empty. `assets` lists the asset files to download: the key in the file, the attachment id and
the step. The client downloads each one with the attachment route and fills it in
(`fillWorkflowFileText`), because one Team API frame cannot hold the asset bytes. A text field with
a secret (`redactSecrets`), a missing asset file or a file that is too large gives a `problem` and no
`text`, and the secret does not leave the host. Import has no route: the client reads the file, the
person chooses an agent or channel for each name, the client uploads the assets as attachments, and
`create` makes a paused copy. The desktop app and the web client show Export and Import in the
workflow menu only when the host has the capability. The phone does not edit workflow graphs, so it
does not export or import. The capability goes to protocol 10 peers.

The optional event `workflows-changed { workflowId }` names the workflow that changed, so the
client reads it again. A client without the capability shows `serverTooOld` on the Workflows page.

The desktop app and the mobile app decode the answers with the same module,
`packages/team-client/src/workflow-decoding.ts`. The host sends `workflows-changed` for each run
and step change, so the mobile list, run and drawer read again on the event and do not poll.

The mobile app edits a workflow as a list of steps, not as a canvas
(`apps/mobile/src/features/workflows/model/workflow-outline.ts`). A graph with one trigger, at most
one condition, and one path in and out of each step, except the step where the two condition paths
join, becomes an outline. A change to the outline writes the edges of its steps again, with the
edge ids of the desktop canvas. A new step goes to the right of the step before it, and the steps
after it move right by its width. Other nodes, the notes, the shapes and the drawings keep their
places. Any other graph keeps its edges: the phone changes only the settings of its steps. A save
that a newer revision refused shows the conflict, and the person keeps the draft or loads the saved
workflow. The pins of the mobile drawer stay on the phone, in the workspace preferences of the
account and server (`pinnedWorkflows`); the host does not know them.

The phone also uses the version, single-step and stop-step routes, and `workflows-github-v1`, as a
joined desktop does. An owner or admin adds and changes a GitHub trigger or output there
(`apps/mobile/src/features/workflows/model/workflow-github.ts` reads and writes the same fields as
the desktop cards); a member reads them, the event history and the item of a run. With
`workflows-chats-v1` and `routine-results-v1`, an owner or admin also adds and changes Telegram and
Slack triggers and outputs (`apps/mobile/src/features/workflows/components/workflow-chat-fields.tsx`).
The chats, workspaces and channels come from the routine-results options, so the fields are the same
as on the desktop cards. Discord triggers and outputs show read-only on the phone, because no route
sends the Discord roles. Email triggers and outputs also show read-only on the phone, because the
phone has no Email page.

### Workflow folders

The optional `workflow-folders-v1` capability (`team-protocol/workflow-folders-v1.ts`, protocol 10)
adds `POST /v1/workflow-folders` and `POST /v1/workflow-folders/actions` for the folders of the
Workflows page. The folders are one flat list for the server, and a workflow is in one folder or in
none. The folders are a layout only: a change moves, copies and deletes no workflow. The host keeps
them in `openbot-workflow-folders-v1.json` in its user data (`src/backend/workflow-folders-store.ts`,
a versioned JSON file), and `src/main/workflow-folders-service.ts` applies each action (create,
rename, delete, place) for the `workflows:folders` and `workflows:folder-action` IPC of this computer
and for the route, so a joined server uses the same rules (`applyWorkflowFolderAction` in
`@openbot/contracts/ipc-workflow-folders`). The placement shows only the workflows that the member
can see, with the same filter as the workflow list. A member who may use workflows reads each empty
folder and each folder with a workflow that the member can see; a folder with only hidden workflows
does not show. Each member who may use workflows creates folders. To rename or delete a folder, to
place a workflow, or to create a folder with workflows, the member needs `manage` access to each
workflow that the action changes or that the folder holds, and gets 403 without it and 404 for a
workflow that they cannot see. A refused change is
404 for a folder or a workflow that the host does not have, and 400 for each other rule. Each route
answers the full snapshot that the member can see. The service reads the workflow ids from the
workflow list and removes the entries of deleted workflows on each read and before each change, so
a workflow that an agent, a transfer or a restore deletes also leaves its folder. A stale entry
stays in the file until the next saved change.

After each saved change, the host sends the optional event `workflow-folders-changed`, with no data,
only to the connections that advertise `workflow-folders-v1`; `application-services.ts` emits it
through `AgentService`, so this computer's windows get it too. The desktop with a joined server and
the web client hide the folders while the host does not have the capability, and read the folders
again after the event and after a reconnect, with the workflow list. The phone does not show workflow folders. The instance
transfer does not carry the folders.

### CRM

`crm-v1` serves the CRM (see [CRM](agents.md#crm)) to a joined desktop and to the web client. Its
routes are `POST /v1/crm/<name>`: `overview`, `customers`, `payments`, `activity`, `apply`,
`source-connect`, `source-disconnect`, `source-sync`, `settings` and `set-settings`. The contract header in
`team-protocol/crm-v1.ts` records the grant:

- Only an owner or admin reads or changes the CRM. A member gets 403 on every route, and the host
  sends `crm-changed` only to owner and admin clients (the broadcast loop in `team-api-server.ts`).
- Customers cross in pages of at most 500, ordered by `number`; payments and activity cross in pages
  of at most 500 with an opaque cursor. A payments or activity page that does not fit in a frame gets
  413 `tooLargeToSend`; a customers page is cut and its cursor moves to the last customer sent.
- A Stripe key goes to the host only in `source-connect`. The host keeps and uses it; no response
  or event carries it back, only its last four characters (`keyHint`). The sync runs on the host,
  so a joined server pulls from Stripe with no client open.
- `settings` and `set-settings` read and write the Server Settings > Experimental switch. The CRM is
  off by default. The routes answer while it is off, but the clients hide the CRM page and the CRM
  button, so the switch is data and not a capability. A change sends `crm-changed`, so each owner and
  admin client reads the switch again.
- A host without the CRM service, or a client without the capability, gets 400 `serverTooOld`. The
  client hides the CRM page until the host confirms `crm-v1`. Mobile does not show the CRM.

### History extent

`history-extent-v1` lets the chat's scroll rail draw the history that is not loaded on a joined server.
It adds `olderCount` and `oldestAt` (at most 64 characters) beside the frozen keys of `pageInfo` on
`GET /v1/agents/:id/conversation-page` and `GET /v1/direct/conversations/:id/page`, and at the top
level of the `POST /v1/channels/read` page. The host adds them only on protocol 7 and only when the
request advertises the capability, so a released client reads the same bytes as before. A host
without the capability never sends them, so a client keeps them whenever they are present, and a
malformed value fails closed. The WebRTC host peer encodes the local response again with the same
option, so the fields reach the web client and a joined desktop through the data channel too.

### UI blocks

`ui-blocks-v1` carries the interactive block of an `ask_ui` question prompt (see
`packages/contracts/src/ui-blocks.ts`). It adds `uiBlock` beside the frozen keys of a message in
`GET /v1/agents/:id/conversation` and `conversation-page` (messages and references), and in the
`conversation` and `conversation-page` events. The host adds it only on protocol 7 and only for a
connection that advertises the capability. A released client reads the message as its fallback: a
question prompt that it answers through the released prompt route, and the host reads the block's
answer from those answers. A host without the capability never sends `uiBlock`, so a client keeps it
whenever it is present, and a block that the contract refuses fails closed. A privileged action (a
`danger` button, a button with `confirm`, or the primary button of a `danger` confirm), and an answer
in words on a block that has one, is for the owner and admins only; the host answers a member with
403. A secret form value goes to the agent in the tool result. The stored block and the prompt
resolution leave it out. The provider transcript of the tool call can keep it, and the agent can
repeat it in a reply or a thought, which the conversation stores as any other message.

The `ask_ui` tool gives agents only the `confirm` block, to approve an action or a draft; a question
with options goes to `ask_user`. The contract and every client keep `choice` and `form`: OpenBot
builds forms itself, such as the API key and Vault cards, and older messages hold both.

`agent-task-ui-blocks-v1` (`team-protocol/agent-task-ui-blocks-v1.ts`) adds the same `uiBlock`, with
the same normalization and wire budget, to the task conversations of `agent-tasks-v1`: the response
of `POST /v1/agent-tasks/read` and the `snapshot` of the `agent-task-conversation` event. A client
then shows a question in a side thread as its form, such as the API key card. The host adds it only
for a connection that advertises the capability; the frozen agent-tasks-v1 decoder drops it for
every other client. The HTTP and WebRTC clients accept it whenever it is present, and the WebRTC host
peer encodes the local response and the events again with the same option.

`ui-block-auto-answer-v1` (`team-protocol/ui-block-auto-answer-v1.ts`, protocol 9 only) adds
`state.autoAnswer` to the blocks that the two capabilities above already send: the action that the
host presses when nobody answers, its time, and `done` after the host pressed it. The plan card of
`acknowledge_request` uses it. The optional `allowed` marks an answer that a person allowed before
(the email send of an agent that sends without asking); the clients then say "without asking, as
allowed" in place of "nobody answered in time". An older client drops the field and shows the older
text, so the field needs no capability. The frozen `ui-blocks-v1` codecs leave the key out in both
directions, so the host adds it after it encodes a response or an event (`withUiBlockAutoAnswers`),
and the WebRTC host peer adds it again after its own encoding. A client copies it back from the wire
value after it decodes (`addUiBlockAutoAnswers`); the shared team client does this, and the mobile
app shows the countdown with it. The desktop transports do not copy it yet.

`ui-block-vault-v1` (`team-protocol/ui-block-vault-v1.ts`, protocol 9 only) adds `vault`
(`{ kind, saved? }`) to the same blocks in the same way (`withUiBlockVaultRequests`,
`addUiBlockVaultRequests`). It marks the form of `request_vault_item`, and after the save it names
the item and the last four digits of a card; it never holds a secret value. The mobile app shows the
Vault card with it and answers through the released prompt route. A client without it gets the form
as questions. The desktop transports do not copy it yet.

`ui-block-preview-edit-v1` (`team-protocol/ui-block-preview-edit-v1.ts`, protocol 9 only) adds
nothing to the wire of a block. A host with it reads one more key, `_preview`
(`UI_CONFIRM_PREVIEW_ANSWER_ID`), beside the answers of a confirm that has a preview: the text that
the person edited in the card after they pressed the `edit_preview` button. The host gives the text
to the agent as `preview` and stores it as the block's preview and in its fallback question and text,
so the closed card shows what the agent got; the stored resolution leaves the key out. A host without it refuses the key, so the desktop, the
web client and the mobile app open the editor only on a host that advertises it. Elsewhere the
`edit_preview` button answers as any other button, and the agent asks what to change.

`routine-quiet-answers-v1` (`team-protocol/routine-quiet-answers-v1.ts`, protocol 10 only) adds no
route and no field. A host with it sends the `routine_quiet_answer` messages, the text of a routine run
or a teammate update that ended with nothing to report, in pages, live events and read state to a
client that sends it, as the local desktop chat has them. The desktop with a joined server and the web
client show them under their run or update, which starts closed. The mobile app sends it too, but
shows the run row only. Before it, a user on a server could never read a report that the agent ended
quiet by mistake (#11174). A host or client without it leaves these messages out, as before.

### Subagents

`subagents-v1` carries the subagents that an agent started in one turn (see
`packages/contracts/src/ipc-conversation-subagents.ts` and `team-protocol/subagents-v1.ts`). It adds
`subagents` beside the frozen keys of a message in `GET /v1/agents/:id/conversation` and
`conversation-page` (messages and references), and in the `conversation` and `conversation-page`
events. The host adds it only on protocol 7 and only for a connection that advertises the capability.
A released client reads the message as its fallback: a `subagents` message whose text lists the
subagents by title. A host without the capability never sends `subagents`, so a client keeps it
whenever it is present, and a list that the contract refuses fails closed. The host sends each list
through `clampConversationSubagents`, so only known keys go out, and the lists of one page share a
wire budget, newest first. The task conversations of `agent-tasks-v1` do not carry it. The WebRTC
host peer encodes the local response and the events again with the same option.

### Video generation

`video-generation-v1` (protocol 9 only) carries the request of a video that an agent made with a
tool (see `VideoGenerationInfo` in `packages/contracts/src/ipc-conversation-messages.ts` and
`team-protocol/video-generation-v1.ts`). It adds `videoGeneration` beside the frozen keys of a
message in `GET /v1/agents/:id/conversation` and `conversation-page` (messages and references), and
in the `conversation` and `conversation-page` events, as `subagents-v1` does. The host adds it only
for a connection that advertises the capability. A released client reads the `video_generation`
message as its fallback: the mp4 in `attachments`, with no prompt or aspect ratio. A host without
the capability never sends `videoGeneration`, so a client keeps it whenever it is present, and a
value that `isVideoGenerationInfo` refuses fails closed. Only known keys go out, and the values of
one page share a wire budget, newest first. Channel messages and the task conversations of
`agent-tasks-v1` do not carry it. The WebRTC host peer encodes the local response and the events
again with the same option.

### Prompt multi-select

`prompt-multi-select-v1` carries `multiSelect: true` on an agent question that takes more than one
option, such as a Claude `AskUserQuestion` question with `multiSelect` (see
`team-protocol/prompt-multi-select-v1.ts`). It adds the flag beside the frozen keys of a question in
the `questionPrompt` of a message in `GET /v1/agents/:id/conversation` and `conversation-page`
(messages and references), in the `conversation` and `conversation-page` events, in the `prompt`
event, and in the `pendingPrompts` of the `runtime-snapshot` event. It also adds it to the messages of
the channel read route (`/v1/channels/read`), to the agent task read route (`/v1/agent-tasks/read`)
and to the `agent-task-conversation` event, so a question in a group chat or a task thread keeps it.
The host adds it only on protocol 7 or 8 and only for a connection that advertises the capability; on
the channel and agent task routes and events, only for a connection that advertises the capability.
A released client that does not read the flag on a route shows the question as a single choice, and
its one answer is valid for the question. A host without the capability never sends the flag, so a
client keeps it whenever it is present, and a value that is not a boolean fails closed. The WebRTC
host peer encodes the local response and the events again with the same option. The phone shows
check boxes and a "Done" button for such a question.

### Prompt detail

`prompt-detail-v1` (protocol 10) carries the `detail` text under an agent question, such as the
commands that `ask_user` asks the user to run (see `team-protocol/prompt-detail-v1.ts`). It goes in
the same places as `prompt-multi-select-v1`. The frozen codecs leave `detail` out. The host adds it
after the frozen projection, only for a connection that advertises the capability: `team-api-server.ts`
for HTTP responses and events, and the WebRTC host peer for its responses and event frames. A question
gets the detail of the source question with the same message id, or, for a `prompt` event and a
`pendingPrompts` item, the same agent, thread, turn and `requestId`, and the same question `id`. A
client copies `detail` back from the wire value after it decodes: the shared team client (web client
and phone) and, on desktop, `remote-server-http.ts`, `remote-server-event-stream.ts` and
`team-webrtc-client-transport.ts`. Both sides keep only a nonempty string of at most
`INPUT_LIMITS.promptQuestion` characters. A client or a host without the capability sends and shows the
question as before. The iPhone app shows the detail under the question in the question card.

### Reasoning efforts

`reasoning-efforts-v1` lets an agent `reasoningEffort`, a model `defaultReasoningEffort` and each of
its `supportedReasoningEfforts` be `none`, `minimal` or `ultra`, in addition to the five protocol 8
levels (see `team-protocol/reasoning-efforts-v1.ts`). The routes and events do not change. Only
protocol 9 advertises it. For a connection without the capability, the host changes each of these
fields in every response, event and agent view to the nearest released level: `none` and `minimal`
become `low`, `ultra` becomes `max`, and a list keeps each level once. A workflow step `effort` and
text do not change. A released peer that saves an agent with the changed level replaces the exact
level. The WebRTC host peer sends the local request and the events socket with the peer's
capabilities, so a relayed peer gets the same levels.

`reasoning-efforts-v2` (protocol 10, `team-protocol/reasoning-efforts-v2.ts`) adds `persistent`, the
Codex Persistent mode of GPT-6.3 Astra. The host sends `persistent` only to a peer that has both
capabilities. A peer with only `reasoning-efforts-v1` gets `ultra`, and a peer without either gets
`max`. A client offers `persistent` only when the host lists it for the model. A workflow step does
not offer `persistent`, so `WORKFLOW_FORMAT` does not change. A Codex turn with `persistent` can stay
silent for up to 25 hours before the host stops it as stalled, because the mode waits up to 24 hours.

### Context usage

`context-usage-v1` carries how full the context window of each agent is, so a desktop joined to a
server shows the context meter of that server's agents (see `team-protocol/context-usage-v1.ts`). It
adds `contextStates` and `threadContextStates` beside the frozen keys of the `snapshot` of the
`runtime-snapshot` event, with the frozen keys of `AgentContextState` and the `botId` spelling of the
rest of that snapshot. The host adds them only on protocol 8 and only for a connection that
advertises the capability, so a released client gets the snapshot that it got before and shows no
meter. The host filters the states as the rest of the snapshot, so a member gets only the agents that
the member can see. It drops a category that the capability does not name, and a state that the v1
shape cannot describe, such as a later compaction status, so a client never refuses the snapshot for
it. A host without the
capability never sends the fields, so a client keeps them whenever they are present, and a value that
the runtime snapshot decoder refuses fails closed. A new socket gets a new snapshot, so the meter
comes back after a reconnect. The WebRTC host peer encodes the events again with the same option.
Compacting the context of a joined server's agent stays local only: the Team API has no route for it.
The iPhone app advertises the capability through the shared team client, but it shows no meter.

### Background work

`agent-background-work-v1` (protocol 10) tells a client that an agent waits for its own background
work after its turn ended (see `team-protocol/agent-background-work-v1.ts`). It adds `backgroundWork`
beside the frozen keys of the `snapshot` of the `runtime-snapshot` event: one entry for each waiting
chat or thread, with `botId`, `taskId` (`null` for the agent's chat) and `since`. The host adds it only
for a connection that advertises the capability, and filters it as the rest of the snapshot. The
desktop and the web client show a waiting row with a timer in the chat or the thread until the job
wakes the agent. A host without the capability never sends it, so the client shows no row. Only a
Claude agent reports background work. The iPhone app does not show the row.

### Plan steps

`agent-plan-steps-v1` (protocol 10) gives a client the plan step of each agent's running turn (see
`team-protocol/agent-plan-steps-v1.ts`). It adds `planSteps` beside the frozen keys of the `snapshot`
of the `runtime-snapshot` event: one entry for each running turn whose plan has 2 or more steps, with
`botId`, `turnId`, `current` and `total`. `current` is the step in progress, or the first step that is
not completed. The backend sends a new runtime snapshot when the step of a plan changes. The host adds
the field only for a connection that advertises the capability, and filters it as the rest of the
snapshot. The iPhone Live Activity shows "Step N of M" while one agent works. The host's Live Activity
push and the app's own update read the same value, so the two agree. A host without the capability
never sends it, so the phone shows no step.

### Queue window

`queue-window-v1` keeps the queue snapshot of a long-lived agent inside one WebRTC frame. The
mailbox keeps every finished delivery, and the released `GET /v1/agents/:id/queue` answers all of
them. After some weeks of use, that answer is larger than the 2 MiB JSON frame, so the host peer
answers `error.remote.responseTooLarge` and the phone and the web client cannot read the queue.

On protocol 7, when the request advertises the capability, `GET /v1/agents/:id/queue` and
`POST /v1/agents/:id/queue/edit` keep every queued, starting and running delivery, the `editing`
mark included. Then they keep every failed, interrupted and cancelled delivery, newest first, while
it fits in `WEBRTC_FRAME_BODY_BUDGET`: the phone and the web client show the failure reason of a
failed message, and hide a cancelled message, at any age. Only completed deliveries leave the
window: the newest 100 by `createdAt` stay, while they fit, for the receipts of recent messages.
The kept deliveries stay in queue order, and the wire shape and keys do not change. A request
without the capability, and every protocol 6 or older request, gets the full list as before.

Every current client sends `teamCapabilitiesForProtocol(7)`, so the phone, the web client and a
joined desktop get the window without other client code. A released phone keeps the full list
until it updates. `scripts/queue-window-e2e.ts` checks the frame size with and without the
capability.

### Open queues of all agents

`agent-active-queues-v1` adds `POST /v1/agent-active-queues/list`. A client reads the open work of
each visible agent (queued, starting and running deliveries, the failed deliveries of a failed turn,
and the welcome mark) in one request, not one `GET /v1/agents/:id/queue` for each agent. On a server
with many agents, those reads filled the data channel after connect and delayed the chat. The
answer has no finished history; agents that do not fit in one WebRTC frame, or that have more than 200
open deliveries, are in `omitted`, and the client reads them on the released route. The web client and a joined desktop use the route on
connect, resync, agent changes and `queue-invalidated`, and read the full queue of an agent when the
user opens its chat. A host without the capability gets the released per-agent reads.
`scripts/team-api-routes-e2e.ts` checks the route.

### Browser control and page state

The frozen `browser-changed` event and `GET /v1/browser/tabs` drop unknown tab keys in released
clients, so two optional capabilities send their tab state on their own event and routes. A client
merges it into the tab list: the desktop main process in `remote-server-event-refresh.ts`, and the
web client in `web-client-context.tsx` and `web-runtime.ts`. A member does not see a private tab in
either one.

`browser-user-control-v1` lets any member who can see a tab take it from its agent and give it back:
`POST /v1/browser/user-control` (state), `/take` and `/release`, each with `{ tabId }` except the
state, and each answering with the held tab ids. While a person holds a tab, the owning agent's
browser tool calls on it wait until the release. The host refuses a take while a secret request is
active on the tab, and releases the holds of a session when it ends. Each change sends
`browser-user-control-changed { tabIds }`.

`browser-teach-v1` (protocol 9 only) lets a member show a task in an agent's tab that they can see:
`POST /v1/browser/teach/start` (`{ tabId }`, answers `{}`) takes the tab for the member and starts
the recording, and `POST /v1/browser/teach/stop` (`{ tabId, save }`) gives the tab back and answers
`{ steps }`, at most 200. Only the session that started the recording can end it; another session
gets no step and changes nothing. A client shows the action only when the host also has
`browser-user-control-v1`.

`browser-page-state-v1` adds `POST /v1/browser/page-state` (empty body) and `POST /v1/browser/stop`
(`{ tabId }`). Both answer with `{ tabs: [{ tabId, canGoBack, canGoForward }] }`, and each change
sends `browser-page-state-changed` with the same list. A stop ends the load at once, before the queued
tab operations, and a stop of a tab that does not load changes nothing. A client shows Stop only for a
host that reports the page state; for an older host, Back and Forward stay enabled.

`browser-permissions-v1` (protocol 10) adds `POST /v1/browser/permissions` (empty body) and
`POST /v1/browser/permissions/answer` (`{ tabId, requestId, allow, always?, location? }`, with
`location: { latitude, longitude, accuracyMeters }`). Both answer with
`{ requests: [{ tabId, id, origin, permission: "geolocation" }] }` for the tabs that the session can
see, and each change sends `browser-permissions-changed` with the same list. The frozen tab projection
does not carry the request, so the client adds it from this list. An Allow must carry the location of
the member's device; without it the host answers 400 `browserLocationRequired`. `always: true` is
valid only with an Allow, and keeps the Allow and the location for the origin in all tabs of the same agent (or thread) until the host restarts. A client shows the
Allow and Block question only for a host with the capability. For an older host, the page gets Block, as
before.

`browser-sign-in-v1` adds `POST /v1/browser/sign-in` with `{ tabId, cookies }`, up to 150 cookies,
and answers with `{ cookies }`, the count that the host set. Some sites refuse a sign-in from a
data-center address, but accept the session that the member's own computer made. The desktop opens a
window on this computer (`src/main/local-sign-in-window.ts`) with its own session in memory, the
sandbox of the embedded browser, and no downloads or permissions other than a clipboard write. When
the member selects Done, it sends only the cookies of the tab's site: the tab's host, a parent domain
that is not a top-level one, or a subdomain (`browserSignInCookieFitsHost`, which both sides apply).
It leaves out Cloudflare's address-bound `__cf*` and `cf_*` cookies. The host sets the cookies in the
tab's session and loads the tab again. A shared tab uses the shared browser session, so every agent
and member on the server then has the sign-in. The host never sends the values back or records them.
On a server, the agent prompt tells the agent to stop a refused sign-in and call `request_takeover`
with `reason: "sign-in-blocked"`. The host adds that reason beside the frozen takeover projection, in
the `browser-takeover-requested` event and in `pendingBrowserTakeovers`, only for a client with
`browser-sign-in`. A client decodes a present reason and refuses an unknown one. The takeover card in
the desktop app shows the button for a web tab. With the reason, the card asks only for the sign-in
on this computer and has no "I'm done" button. A sign-in that sets cookies completes the takeover of
that tab.
The window does not send by itself. A site can show more steps after it sets its session cookie, for
example a verification code on a page with no sign-in word in its address, so only Done sends
(#17404). After a send that set cookies, when the window shows a page of the site that is not a
sign-in step (`src/main/browser-sign-in-page.ts`) and the server tab still shows a sign-in step, the
desktop opens the window's page in the tab (with `browser-navigation`). For the pages only, the site
also includes the other subdomains of the same registrable domain (`tldts`, private suffixes kept
apart), because some sites sign in on one subdomain and then show the page on another (#11219). The
cookies and the page storage keep the scope above.
The desktop discards the window's session after a send that set cookies, on Cancel, and at shutdown.
A failed send keeps it, so Done can try again. The web client has no menu item: a web page cannot
read the cookies of another site.

`browser-sign-in-storage-v1` (protocol 9 only) adds `POST /v1/browser/sign-in/storage` with
`{ tabId, cookies, storage }` and answers with `{ cookies, storage }`, the counts that the host set.
Some sites keep the sign-in in the page storage (localStorage), not in a cookie (#8686). `storage` is
null, or the origin of the window's page and its pairs, at most 1000 pairs and 262,144 characters in
all. The window reads the page storage in its isolated world when the page is on the tab's host,
after each page load and at Done, and keeps the last copy, so a closed window still sends it. The host sets
the cookies as `browser-sign-in` does. It writes the pairs only when the tab shows the same origin,
keeps the other pairs of that origin, and loads the tab again when it set a cookie or a pair. A
desktop uses this route when the server advertises the capability, and `browser-sign-in` with
cookies only for an older server. The host never sends the values back or records them.

`browser-http-sign-in` (protocol 10) is for a site that asks for its sign-in in its own prompt (HTTP
Basic or Digest), not in a page field (#8462). Before it, Electron cancelled such a prompt, and the
tab and the takeover showed only the empty 401 page. The host records a prompt only for a page load
over HTTPS that is not for a proxy (`#siteSignIn` in `src/backend/browser-host.ts`). Electron still
cancels it, so the page load and the agent do not wait. The tab shows the prompt as
`httpSignIn: { origin, refused? }`, and a snapshot gives the agent a `needs-user` challenge that tells
it to call `request_takeover`. `POST /v1/browser/http-sign-in` (empty body) and
`POST /v1/browser/http-sign-in/answer` (`{ tabId, username, password }` or `{ tabId, cancel: true }`)
both answer with `{ tabs: [{ tabId, origin, refused }] }`, and each change sends
`browser-http-sign-in-changed` with the same list, filtered like the page state. The host keeps an
answer in memory for one try at the same origin and realm, loads the tab again, and forgets it at the
next commit. A second prompt after that try shows `refused: true`. A navigation to another page
closes the prompt, and a cancel keeps the page. The desktop and the web client show the sign-in in a
popover under the address bar of the browser view and of the browser window, and mobile shows it above the live view, only
when the host has the capability. The host never sends the answer back or records it.

`browser-vault-skip-v1` (protocol 9 only) adds `vaultSkip` beside the frozen takeover projection, in
the `browser-takeover-requested` event and in `pendingBrowserTakeovers`. The host sets it on a password
or code card when the host did not fill a saved login (#7262): `agent-script` or `field-kind` when
the agent named a saved login, `login-choice` when several fit or the named one is not for the site,
`no-secret` when the login has no password or authenticator key, and `vault-unreadable` when a password
manager could not be read. It names no login, account or value. With no saved login for the site, the
card has no reason, because asking the user is the usual step. The host does not read the vault only
to choose a reason: a password manager sync would delay the card.
The host adds the field only for a client with the capability. A client decodes a present value and
refuses an unknown one. The secret card on the desktop, the web client and mobile shows one line that
says why; an older host or client shows the card with no reason. The agent still gets its own
`vaultSkipped` text in the tool result.

### Skill events

`skills-events-v1` adds one optional event, `skills-changed { agentId }`. The host sends it after
each change to the installed skills of an agent: install, update, uninstall, turning a skill on or
off, and a skill an agent creates. `SkillMarketplaceService` calls its refresh callback after every
write, and that callback emits the event through `AgentService`, so this computer's windows get it
too. The event carries no skill data: a client reads the list again through `installed-skills` or
`skills-admin-v1`. `team-protocol/optional-events.ts` is the one place where each transport
recognizes the optional events that the frozen base vocabularies reject.

### Browser profile events

`browser-profiles-events-v1` adds one optional event, `browser-profiles-changed`, with no data. The
host sends it after each create, rename, color change, clear and delete of a named browser profile,
and after each change of an agent's profile. `BrowserProfileService` calls its `onChanged` callback
after each change that succeeds, and that callback emits the event through `AgentService`, so this
computer's windows get it too. A client reads the list again through `browser-profiles-v1`: the
desktop Browser profiles section and agent setting, the web client and the phone show a change made on
another device while the page is open.

### Client use

The host counts each authenticated request that is not `GET`, `HEAD` or `OPTIONS` as use of its
session (`isClientUse` in `src/main/team-api/client-use.ts`), unless its path is in `PASSIVE_ROUTES`
or `PASSIVE_PATTERNS`. Use from another session of the member stops the phone push for 30 seconds,
and use keeps a hosted server running. A client sends some `POST` reads by itself: on a timer, on a
host event such as `runtime-snapshot`, or when a page loads. Put each such read route in
`PASSIVE_ROUTES` in the change that adds it, so that an open client that nobody uses does not stop the
phone push. Keep a route that changes data out of the list. `scripts/computer-activity-e2e.ts` checks
both cases through the Team API.

### Focus use

`focus-use-v1` adds `POST /v1/client/focus` with an empty body. Only a hosted server advertises it
(`focusUse` in `TeamApiOptions`), and the capability is v7 only. A client sends it while its app has
focus and the server is online, through `createFocusUsePing` in `packages/team-client`: the desktop
main process, the web client and the mobile app each give it their own focus signal and transport.
The host keeps the focus period of each session apart from `#sessionUse`, so a focused desktop does
not stop the phone's push notifications. A ping moves `lastClientUseAt` only for 30 minutes after the
later of the last user action of its session and the start of its focus period. The route is in `PASSIVE_ROUTES`, so the generic client use path
does not count it. See [hosted servers](../hosted-servers.md) step 5.

### Computer activity

`computer-activity-v1` adds `POST /v1/client/activity` with `{ idleSeconds }`, the whole seconds since
the last keyboard or mouse input on the computer of a desktop app, in any app. The host answers
`{ phones }`: whether it sends notifications to a phone of the calling member. A host advertises it
when it sends phone notifications (`pushNotifications` in `TeamApiOptions`), and the capability is v9
only. `PushNotificationService.computerInput` keeps the input time of each session in memory and
uses it for the away time only. It removes an old time at the next report and at the end of the
session. A phone of the same member stays quiet until that time passes, as after a send
from another session. The route is in `PASSIVE_ROUTES`: input on a computer does not keep a hosted
server running.

The desktop main process sends it through `ComputerActivityReport`, owned by `RemoteServerManager`. It
reads `powerMonitor.getSystemIdleTime` each sixth of the away time (at most 5 seconds, at least 1) and
tells each joined server that is online, advertises the capability, and whose events the desktop shows
now: a focused main or chat window, or desktop notifications on with the server not muted and its level
not "Nothing". It sends only when there was input after its last send, so the last send after the
member leaves gives the time of the last input. A host that answers `phones: false` is not told again
for 5 minutes, so a host without a phone of the member does not learn when the member is at the
computer. The web client cannot read the idle time of the computer and does not send it. The owner of
the host computer needs no report: the host reads `powerMonitor` itself (`hostComputerInUse`).

### Library folder events

`library-folders-events-v1` (`team-protocol/library-folders-events-v1.ts`, protocol 9 only) adds one
optional event, `library-folders-changed`, with no data. `LibraryFoldersStore` calls its `onChanged`
listeners after each change that it saves: a change from a member through the route or the IPC, an
agent that saves a file into a folder path, and the start-up removal of the folders of deleted agents
and of the entries of deleted files. `application-services.ts` emits the event through `AgentService`,
so this computer's windows get it too. The host advertises the capability with `library-folders-v1`.
A client reads `POST /v1/library-folders` again: the desktop Library (`library-folders.ts`), the web
client and the phone (`apps/mobile/src/features/servers/model/use-library-folders.ts`) show a change
made on another device or by an agent while the page is open. A client of an older host reads the
folders again after a storage scan only. The phone also scans again when the folders name a file
that its last scan does not have, as after an agent saved a new file into a folder.

### Admin capabilities

An owner or admin of a joined server manages its host through optional `POST /v1/admin/...` routes.
Each capability has a frozen codec in `team-protocol/<name>-v1.ts`, registered in
`team-protocol/optional-routes.ts`, and both transports use it. Every route calls `requireAdmin`,
except those that also answer a member: `/v1/browser/tab-profiles`, `storage-disk-v1`, `storage-user-files-v1`,
`storage-channel-v1`, `library-folders-v1`, `agent-fast-mode-v1`, `agent-speed-v1`,
`model-steering-v1`, `model-visibility-kept-v1`, `provider-model-source-v1` and `usage-credits-v1`. The
host advertises a capability only when its `TeamApiAdmin` member exists.

| Capability | Grants | IPC group |
| --- | --- | --- |
| `agent-admin-v1` | Agent access and auto-approve | `agentAdmin` |
| `agent-host-settings-v1` | Agent Computer Use, local scripts, and messages while it works; reads the host default | `agentAdmin` |
| `agent-backup-models-v1` | Agent backup models: the order and whether to switch without asking. Unknown providers are refused | `agentAdmin` |
| `agent-backup-model-effort-v1` | A reasoning effort on each backup model (`order[].reasoningEffort`) in the `agent-backup-models-v1` routes. A client of a host without it hides the effort. When a peer without it saves the list, the host keeps the saved effort of each model that stays in the list. Protocol 10 only | `agentAdmin` |
| `agent-task-limit-v1` | Agent task limit: how many tasks run at the same time, 1 to 4, or the host default | `agentAdmin` |
| `agent-new-chat-v1` | Whether the agent starts a new chat itself when its chat gets long. The read gives the agent's choice or the host default; a change saves the agent's choice. Protocol 9 only | `agentAdmin` |
| `agent-plan-card-v1` | Whether the agent shows its plan before a long task; reads the value that applies on the host. Protocol 9 only | `agentAdmin` |
| `agent-builtin-memory-v1` | Whether the agent uses OpenBot memory (`/v1/admin/agents/builtin-memory`, `/update`). When it is off, the agent gets no saved memories, its memory tools refuse, and the memory review saves no memories; saved memories stay. A user can then connect a memory app such as Mem0. Protocol 10 only | `agentAdmin` |
| `agent-email-send-v1` | Whether the agent sends email without asking (`/v1/admin/agents/email-send`, `/update`). The read gives `emailEnabled` and `sendWithoutAsking`; while email is off on the host, both are false and the clients hide the switch. The value is the same consent as "Send, don't ask again" and the `sendMode` of `email_mailboxes` (`agentsSendWithoutAsking` of `email-preferences.json`). Owners and admins only. Protocol 10 only | `agentAdmin` |
| `agent-memory-source-v1` | The memory source of the agent: OpenBot, Off, Hindsight or Mem0 (`/v1/admin/agents/memory-source`, `/update`). An app source needs the agent's own MCP row `memory-<app>-<agentId>` with the app URL and an `#account-` sign-in; the host refuses another row with 400 and limits the row to no agent, so only the memory tools use it. The memory tools then save and find memories in the app; memories that OpenBot saved stay. Off writes the same `memory: false` as `agent-builtin-memory-v1`. Protocol 10 only | `agentAdmin` |
| `agent-memory-source-self-hosted-v1` | Local or self-hosted Hindsight servers and optional memory bank names (`bankId`) in the `agent-memory-source-v1` routes. Accepts a custom `http` or `https` URL (or an API key header) on the agent's `memory-hindsight-<agentId>` row without OAuth sign-in, and returns `selfHosted`, `url`, `bankId` and `hasApiKey` (never the key value). Clients without this capability on the host hide the local server option. Protocol 10 only | `agentAdmin` |
| `agent-defaults-v1` | Server Settings › Agents of the host: the defaults of local scripts, the agent's own new chats and the plan card, the plan start time, the local script limit for each hour, the commit co-author line and "Steer agents while they work", and the own value of each visible agent. An update changes only the fields it sends; a choice sets `default`, `on` or `off` for a list of agents. Owners and admins only. Before it, these defaults were a local choice of the host. Protocol 9 only | `agentAdmin` |
| `agent-fast-mode-v1` | Whether the agent asks for the fast service tier, and the host models that have one with the tier id (the released model list drops it). A member reads it with view access to the agent and changes it with manage access, as the model and effort. Protocol 9 only | `agentAdmin` |
| `agent-speed-v1` | The speed of the agent: standard, fast or ultrafast. Its model list adds the Ultrafast tier ids and the Claude models, which `agent-fast-mode-v1` leaves out. A client that advertises it asks the user to confirm the price before it turns on a faster speed for a Claude agent. The access is that of `agent-fast-mode-v1`. A client uses it in place of `agent-fast-mode-v1` when the host has both. Protocol 9 only | `agentAdmin` |
| `agent-folders-v1` | The folders that an agent can change besides its workspace, and the folders in them that it must not change: read, add, remove, exclude, include. Lists the folders in one host folder (no files, no hidden folders, at most 500), with the home folder and at most 32 disks, so that a phone or the desktop app of a member can pick one. The host checks each folder as the desktop folder picker does (`src/main/agent-folders.ts`). Protocol 9 only | `agentFolders` |
| `channel-folders-v1` | The folders of a group chat, which all its member agents can change: read, add, remove, and a list of the folders in one host folder, as `agent-folders-v1` gives. The host checks each folder as the desktop folder picker does (`src/main/channel-folders.ts`). Owner and admin only. Protocol 10 only | `channelFolders` |
| `agent-instructions-v1` | Read and save the instruction file at the root of an agent's workspace (`AGENTS.md`, or `CLAUDE.md` in an older workspace). A save sends the text that the edit started from; the host refuses it with 409 when the file changed. The workspace path does not cross the wire, and a client cannot show the file in its file manager. Protocol 9 only | `agentInstructions` |
| `browser-profiles-v1` | Named browser profiles of the host: list, create, rename, recolor, clear, delete, and the profile of each agent. One route, `/v1/browser/tab-profiles`, also answers a member: the profile label of each tab that the member can see. Cookies and site data stay on the host. Advertised when the host has `browserProfiles` | `agentAdmin` |
| `browser-proxies-v1` | Saved proxies of the host's named browser profiles: list, save, delete, and the proxy of each named profile (`/v1/admin/browser-proxies`, `/save`, `/delete`, `/v1/admin/browser-profiles/proxy`). The list also has the computers of members, and `/computer` adds the computer of the member who sends it; no member can add the computer of another. A password goes to the host only in a save request and never comes back. Advertised when the host has `browserProfiles` | `agentAdmin` |
| `browser-egress-v1` | The data channel `openbot.browser-egress.v1`, which a desktop client opens only while its member shares the internet connection of that computer with the server. Only the host opens streams: each is one TCP connection of a browser profile with that member's computer as its proxy. The client connects only to a public internet address that it resolved itself, on any port. At most 256 streams, 256 KiB of credit for each stream. A lost egress channel never closes the connection. Advertised when the host has `browserProfiles` | the member's own computer |
| `browser-profiles-events-v1` | One event with no data, `browser-profiles-changed`, after each change of the named browser profiles or of an agent's profile. A client reads the `browser-profiles-v1` routes again. Advertised when the host has `browserProfiles` | `browserProfiles` |
| `skills-admin-v1` | List, install, remove, enable skills by marketplace id | `agentAdmin` |
| `shared-tables-v1` | List and delete shared tables | `sharedTables` |
| `agent-install-v1` | Add an agent from a listing or a shared template, by id | `agentAdmin` |
| `agent-update-v1` | Update an agent added from a listing to the listing's current version, by id | `agentAdmin` |
| `agent-publish-v1` | Preview, publish and unpublish an agent's share link. The host builds the template, checks it for secrets and publishes it with its own account; the client sends only the share card | `agentAdmin` |
| `providers-v1` | Code sign-in, provider API keys, managed runtimes, custom endpoints | `providerAdmin` |
| `instance-transfer-v1` | Export and import the server's agents and server settings as a transfer file | `instanceTransfer` |
| `instance-transfer-chunks-v1` | Send and get the transfer file of `instance-transfer-v1` in parts of 8 MiB, up to 2 GB; `apply` and `discard` of `instance-transfer-v1` take the token of an upload | `instanceTransfer` |
| `instance-transfer-large-v1` | Start an upload or a full copy export of a transfer file up to 64 GB and 500,000 files (8,192 parts); the other parts stay on `instance-transfer-chunks-v1` | `instanceTransfer` |
| `providers-v3` | Code sign-in for Codex, Claude and Grok; send the code a Claude sign-in page shows | `providerAdmin` |
| `providers-v4` | Code or link sign-in and managed runtimes, Cursor and Cline included | `providerAdmin` |
| `custom-provider-harness-v1` | List, add and remove custom endpoints as `providers-v1` does; each endpoint in a response names its harness (`opencode` or `pi`). A save names no harness: a new endpoint runs on OpenCode | `providerAdmin` |
| `custom-provider-edit-v1` | List, add, edit and remove custom endpoints. A list names each endpoint's harness and header names. An edit changes the name, address, models, key and headers; no key keeps the saved key, and `value: null` keeps a saved header value. The host keeps the harness and the limits of each kept model. Protocol 9 only | `providerAdmin` |
| `custom-provider-harness-choice-v1` | The routes of `custom-provider-edit-v1`, and a save or an edit names the harness (`opencode` or `pi`). A save runs the new endpoint on that harness; an edit moves the endpoint and the agents on each kept model to it. The host keeps the limits of each kept model. Protocol 9 only | `providerAdmin` |
| `custom-provider-model-settings-v1` | The routes of `custom-provider-harness-choice-v1` under `/v1/admin/providers/custom-model-settings/`, and each model also has `contextWindow`, `maxOutput`, `reasoningEfforts` and `inputs`. In an edit, a value sets the field, `null` clears it, and an absent field keeps the saved value. The released routes still send `{ id, name }` for each model. A client of a host without it hides the model fields. Protocol 10 only | `providerAdmin` |
| `custom-agents-v1` | List, add, replace and remove the host's custom ACP agents. The host starts each command on its computer. An environment value goes only in a save body; a response names the variables only, and `value: null` keeps a saved value. Protocol 9 only | `providerAdmin` |
| `claude-api-key-v1` | No routes. The host saves an Anthropic API key for Claude through the `providers-v1` key routes | `providerAdmin` |
| `codex-api-key-v1` | No routes. The host logs Codex in with an OpenAI API key sent through the `apiKeySet` route of `providers-v1`, `-v5` or `-v8` | `providerAdmin` |
| `provider-usage-reset-v1` | Read the usage reset credits of each provider account on the host, and spend one. Only Codex gives credits | `providerAdmin` |
| `provider-sign-out-v1` | Sign the host's own Claude or Codex sign-in out. The host's other accounts stay | `providerAdmin` |
| `usage-credits-v1` | Whether each provider account of the host keeps working on credits when a plan window is spent (`/v1/usage-credits/list`). A member gets the provider's own sign-ins; an owner or admin also gets the accounts after them. Only the flag travels, no balance. The event `usage-credits-changed`, with no data, says that a flag changed. Protocol 9 only | `agent` |
| `host-admin-v1` | Server name and logo | `hostAdmin` |
| `host-update-v1` | Check for, download and restart into an app update; cancel a restart that waits | `hostAdmin` |
| `host-timezone-v1` | Read and set the server timezone | `hostAdmin` |
| `host-signal-home-v1` | Read (any member) the Signal servers of the host with the latency that the host measures, and choose (owner or admin) one or automatic. Protocol 10 only | `hostAdmin` |
| `host-voice-model-v1` | Read the speech recognition model of the host and its downloads, and select, download, stop or remove a model. Owner or admin. Only a server in server mode, a hosted server or a server on a computer advertises it: the desktop app of a person keeps the model in its own Settings > Voice. Protocol 10 only | `hostAdmin` |
| `host-turn-limits-v1` | Read and set the turns at the same time on the host (1 to 128, unlimited, or automatic) and the default task limit of an agent (1 to 64). Owner or admin. Protocol 9 only | `hostAdmin` |
| `host-agent-limit-v1` | Read and set the most agents on the host (1 to 500, or the default 100). Owner or admin. Protocol 10 | `hostAdmin` |
| `large-agent-lists-v1` | The client decodes agent lists of up to 500 agents. Above 100 agents, the host refuses a client without it. Protocol 10 | none |
| `host-personality-v1` | Read (any member) and set (owner or admin) the response style of the agents | `hostAdmin` |
| `host-shared-instructions-v1` | Read and set Custom behavior: a switch, About me and the rules for every agent. Owner or admin. Protocol 10 | `hostAdmin` |
| `host-key-rotation-v1` | Change the host's key. Owner only: an admin gets 403 | none: only the mobile app sends it |
| `host-restart-v1` | Restart a self-hosted or hosted server now. Owner or admin. Only a host in server mode or a hosted server advertises it. Protocol 9 only | `hostAdmin` |
| `owner-transfer-v1` | No routes. The host can take a new owner: the owner gives the server to another account through the account service, and the host applies the change. Only a host in server mode that OpenBot does not host advertises it | none: the client calls the account service |
| `local-servers-v1` | List the servers that the desktop app runs on the host computer, create one, and delete one. Owner only: an admin gets 403. Only the desktop app's own server advertises it | none: only the mobile app sends it |
| `agent-memory-limit-v1` | Read and set how many memories each agent keeps | `hostAdmin` |
| `memory-review-v1` | Read and set how often the host's agents review their memories in the background, or Off | `hostAdmin` |
| `browsing-memory-v1` | Read and set whether the host records what a person does in an agent's browser tab that they hold, for the memory review of that agent. Protocol 9 only | `hostAdmin` |
| `browser-teach-v1` | Start and stop the recording of a task that a member shows in an agent's browser tab. The steps go only to the session that started it. Protocol 9 only | none: each member, for a tab they can see |
| `skill-learning-v1` | Read and set whether the memory reviews of the host's agents save the skills they learn, ask first, or do not look for skills. Sends the skill name of a skill question in chat messages, and saves that skill on Save (any member with chat level). Protocol 9 only | `hostAdmin`, `agent.saveSkillSuggestion` |
| `feedback-withdraw-v1` | Remove on a feedback thank-you card in an agent's own chat (the owner only, who approves each report). The host takes the report off GitHub with its own OpenBot account, which sent it, and changes the card for every member. Protocol 9 only | `agent.withdrawFeedback` |
| `agent-notification-levels-v1` | Read and set the member's own notification level of the server and of each agent | none: each member, own levels only |
| `notification-rules-v1` | Read and set the member's own notification rules: the defaults (kinds, phone only when away, away time) and the exceptions of the server, each agent and each channel, with devices and mute. The `notification-rules-changed` event goes to that member only. Protocol 10 only | none: each member, own rules only |
| `sidebar-pins-v1` | Read, replace and seed the member's own ordered list of pinned agents and channels | none: each member, own pins only |
| `sidebar-folder-pins-v1` | Read and save `folderItems` with the pins: the member's own list of agents and channels that stay first in their folder. Protocol 10 only | none: each member, own pins only |
| `live-voice-v1` | Start and stop Codex live voice with an agent through the host's Codex sign-in. The `live-voice` event goes to the member who started it. Protocol 9 and later | Each member who can chat with the agent |
| `voice-agent-prepare-v1` | Load an idle Codex chat for a voice conversation. Protocol 10 and later | Each member who can chat with the agent |
| `gemini-live-voice-v1` | Read if the host has a Gemini API key; start, ask and stop Gemini 4 Live voice with an agent; the `gemini-live-voice` event goes to the member who started it. Owner or admin set or remove the key. Protocol 10 only | none: each member who can chat with the agent; the key: owner or admin |
| `machine-resources-v1` | Read the disk, memory and CPU use of the host machine; read and set the alert levels and the owner or admin who gets the `machine-alert` event | `storage`, `hostAdmin` |
| `prompt-cache-ttl-v1` | Read and set how long Claude keeps the prompt cache of the host's agents | `hostAdmin` |
| `claude-compact-window-v1` | Read and set the size at which Claude Code compacts the chats of the host's agents. Protocol 9 only | `hostAdmin` |
| `media-approval-credits-v1` | Read and set the OpenBot credits that one `generate_image` or `generate_video` call of the host's agents can spend before the user must approve it, and the default image and video model. Protocol 10 only | `hostAdmin` |
| `media-approval-choice-v1` | Read the model offer of a pending media approval and allow it with another model, aspect, resolution, duration or sound. Protocol 10 only | `agent` |
| `credits-hold-own-v1` | Let the server owner pay a credits hold with the owner's own credits, on a desktop host. Protocol 10 only | `agent` |
| `openbot-credits-events-v1` | The event `openbot-credits-changed`, with no data. The host sends it when a credits image or video job of an agent or a workflow ends, so the desktop and the web client read the Credits rail balance again. No route and no balance travel. Protocol 10 only | none: an event only |
| `provider-environment-v1` | Read and set the environment variables that each process of the host's Claude, Codex and Gemini starts with. Protocol 9 only | `hostAdmin` |
| `provider-account-models-v1` | Read the models that each account after the first of the host's providers serves and the provider's own sign-in does not, for the model picker of that account. Protocol 9 only | `hostAdmin` |
| `model-visibility-v1` | Read every model of one provider of the host, and set which of them the model picker shows. Every member reads which models the picker folds under Older models or labels New. Protocol 9 only | `hostAdmin` |
| `model-visibility-kept-v1` | Every member reads the models that an admin turned off and that the model list keeps because an agent uses them. A client shows each one only in a model choice that holds it. Protocol 10 only | none: the model list reads it |
| `model-steering-v1` | Every member reads which models of a provider that reports steering for each agent (a custom ACP agent) take a message into the running turn. A model that is not listed does not steer: the client shows "Send now" for it, and the host queues the message. Protocol 9 only | `hostAdmin` |
| `provider-model-source-v1` | Every member reads, for each provider of the host whose own settings give its models from another source, which source that is: a model provider by its name, such as Ollama, or a model list file. No path, address or key. Today only Codex reports one. The model picker shows it on that provider's tab. Protocol 9 only | `agent` (merged into the status) |
| `provider-default-v1` | Read and set the provider that a new agent of the host starts on | none: only the mobile app sends it |
| `agent-access-v1` | Read and set the roles that give members access to agents (see [Roles](#roles)) | `hostAdmin` |
| `server-audit-v1` | Read the changes to the members, roles and agent access of the server (see [Audit log](#audit-log)). Protocol 9 only | `hostAdmin` |
| `server-recap-v1` | Read the Your Year with OpenBot recap of the server (see [Server recap](#server-recap)). Every member. Protocol 10 only | `agent` |
| `routine-calendar-v1` | Read the routine calendar of a range in one request (see the Team API notes). Every member, with the visibility of the agent and channel lists. Protocol 10 only | `agent` |
| `routine-calendar-workflows-v1` | Read the next runs of the workflows with a schedule trigger in a range (see the Team API notes). Every member, with the visibility of the workflow list. Protocol 10 only | `agent` |
| `discord-access-v1` | Read and set which Discord roles can use OpenBot in a Discord server; list its roles | `messaging` |
| `events-v1` | Manage webhook routines, their secrets, and activity | `events` |
| `routine-recovery-v1` | Read and set a routine's missed-run policy; read its runs with the missed occurrences | `events` |
| `routine-results-v1` | List the messaging connections and their places; read and set where an agent routine sends its answers. Deliveries stay on the host | none: only the mobile app sends it |
| `routine-results-whatsapp-v1` | No route or field of its own. The `routine-results-v1` answers can name `whatsapp`, so the options list the host's WhatsApp numbers and a routine can send its answers to one. The host sends WhatsApp only to a client that sends it. Protocol 10 only | none |
| `webhook-tests-v1` | Send one signed test event to a webhook routine | `events` |
| `webhook-sender-secret-v1` | Set a webhook routine's signing secret to a secret that the sender made | `events` |
| `webhook-sender-formats-v1` | No route of its own. The host accepts requests with a URL token, and the answers that make a new routine or workflow webhook secret carry `urlToken`. Only a host with it sends `urlToken`, so a client shows the URL with secret when the answer has it. Protocol 10 only | `events` |
| `webhook-agent-secret-v1` | Give a new signing secret of an agent's webhook routine to that agent as an API key. The answer has only the key name | `events` |
| `vault-v1` | The host's Vault: list, add, change and delete logins, cards and contact info; show one saved password, card number or security code; reset a Vault that the host cannot read. No CSV import. A change sends `vault-changed` with no data, so a client reads the list again | `vault` |
| `vault-v2` | All of `vault-v1`, under `/v1/admin/vault/v2/`, and API keys as a fourth item kind: list each key's variable name and notes, add, change and delete keys, and show one saved key. The host leaves API keys out of every `vault-v1` answer, and `vault-v1` cannot delete or show one, so an older client keeps a valid list. It uses the `vault-changed` event of `vault-v1` | `vault` |
| `vault-v3` | All of `vault-v2`, under `/v1/admin/vault/v3/`, and a two-step (TOTP) key on a login: list items carry `hasTwoStep`, save adds, replaces or removes the key (absent keeps it, empty removes it), and `codes` answers the current code of each login with a key. No route answers with a key. `vault-v1` and `vault-v2` lists leave out `hasTwoStep`, and their save keeps the saved key. It uses the `vault-changed` event of `vault-v1` | `vault` |
| `vault-import-v1` | A CSV password export that an owner or admin sends as text, at most 256 KiB, below the JSON body limit. The host adds its logins as from its own file dialog and answers only the counts. The iPhone app uses it; the phone never calls the `vault-v1` reveal or reset | none: only the mobile app sends it |
| `vault-member-save-v1` | No route or field of its own. The host takes a password save on `browser-secret-vault-v1` and a `request_vault_item` or API key card answer from any member, not only from an owner or admin. The item goes to all agents of the host | `agent` |

These IPC groups take a required server id and route with `scopedHandler`. A key travels only towards
the host; no response carries one, except the `vault-v1`, `vault-v2` and `vault-v3` reveal: it answers the one secret that the
admin asked to show or copy. `providers-v1` has no progress event, so the renderer reads runtime
status again every second while a host download runs. Publishing, macOS permissions, the browser
sign-in and folder import stay on the host.

`providers-v1` signs in Codex only, with a device code. A host that serves `providers-v3` also signs
in Grok (`grok login --device-auth`) and Claude (`claude auth login`), for a host with no visible
browser, such as a hosted server. `src/backend/agent/cli-code-login.ts` reads the link, and for Grok
the code, from the CLI output. The Claude CLI shows its paste prompt only on a terminal, so the host
runs it under the util-linux `script`, and the admin sends back the code that the Claude page shows
(`code-login/submit`). This flow runs only on a Linux host: the macOS `script` refuses a socket for
stdin, and Windows has no `script`. So only a Linux host advertises `providers-v3`; a macOS or
Windows host keeps `providers-v1`, and its clients offer the Codex code sign-in only. The CLI output and the pasted code are secrets; no log line or
error quotes them. How a sign-in ends arrives in the host's agent status, as for Codex.
`serverCodeRouteProviders` in `server-capabilities.ts` picks the providers that the Providers list offers
for a code sign-in, from the host's capabilities.

`providers-v4` adds Cursor and Cline to the sign-in and to the runtime routes. Every host with
provider admin advertises it, so a client offers the Claude sign-in only when the host also has
`providers-v3`. Cursor uses a `link` sign-in: the host runs `cursor-agent login` with
`NO_OPEN_BROWSER=1`, which prints the sign-in page and waits until the page signs the CLI in, so
the admin only opens the page. The ACP `cursor_login` method stops when it cannot open a browser,
so a peer never starts it. Cline uses a device code: the host runs `cline auth -p cline`, which
prints the code before its page. The parser accepts a link only after its line ends, because a
chunk can stop inside one.

When the account is an owner or admin of the active remote server, the server serves `providers-v1`,
and the server has no agent, the workspace shows `ServerOnboarding` before the first-agent form, on
desktop (`WorkspaceServerOnboarding`) and on the web (`WebWorkspace`). It shows the host's providers
through `hostSetupProviderProps`, and Continue stays blocked until a provider is connected. The form
then opens with that provider. The choice stays in memory for the server; it is not written to the
setup file of this computer. A member, the local server, and a host without `providers-v1` open the
form directly.

`host-voice-model-v1` gives the dictation model of the host to a remote admin
(`HostVoiceModelService`, `src/main/host-voice-model.ts`). `read_video` transcribes the sound of a
video without captions with this model, and it never starts a download. Only the models that the host
downloads can be selected; a cloud model gets 400. The download route answers when the first status
of the download arrives, and the download continues on the host; a client reads the route again each
second while a model downloads. The desktop and web clients show it in Server settings > Agent
defaults for a joined server; mobile shows it in Server settings > Agents.

`host-signal-home-v1` gives the Signal server (Signal home) of the host to an owner or an admin
(`HostSignalHomeService`, `src/main/host-signal-home.ts`). The host asks the account service for the
homes (`POST /v2/remote/hosts/:hostId/signal-homes`, machine token) and measures the latency of each
one: one `GET /health/ready` to open the connection, then the median of three more. A home that does
not answer in 3 seconds has no latency. The host uses a measurement again for 60 seconds, because any
member can read the list. The choice is in `openbot-signal-home-v1.json` (`null` is
automatic) and does not go with an instance transfer, because the latency belongs to the computer.
Each host ticket that asks for a home sends it as `preferredSignalHome`. The account service gives
the chosen home when it answers, and the automatic home when it fails or does not answer. A change
asks for a new ticket one second after the answer, so the answer reaches a remote admin first; when
the URL changes, the host moves to the new Signal and its members connect again. While the host is on another home than the chosen one, it checks every 15 minutes that the
chosen home answers from its own network, and only then asks again, so it goes back when the chosen
home answers. When a move fails after the host left its old Signal, the host asks for another home
with the failed URL, as after a Signal failure. A change made while a Signal recovery runs waits
for the recovery to end. The desktop app shows the row in Server settings > General
only while the host is published and the account service lists two or more homes; the web client
shows it for a joined server. Mobile shows a Signal server row in Server settings to each member when the
host lists two or more homes, with the colored latency of the home in use (green under 100 ms, yellow
under 200 ms, red above or with no answer). Only an owner or an admin can open the list and choose. Safe mode reads the saved choice and sends it too.

`host-timezone-v1` reads and sets the server timezone (`openbot-server-timezone-v1.json`; `null` is
automatic, the system zone of the host). When an agent creates a routine, the zone comes from the tool
call first, then from the sender's last message in that turn, then from this setting. The sender's
zone stays in memory only, so after a restart a queued message uses the server timezone. Agent import
and instance transfer use it in place of the system zone. A change does not move existing routines.
On a server, main sets `TZ` to the chosen zone before the app is ready (`applyServerTimezone`),
because Chromium reads the zone of its pages only when a renderer starts: the agent browser, the
agent processes and main use it after the next restart (#8935). "Automatic" still shows and uses the
zone of the computer from before that change.

`host-turn-limits-v1` reads and sets the turn limits of the host (`openbot-host-turn-limits-v1.json`).
`turnLimit` is the most turns that run at the same time on the host; `null` is automatic: 2, 8 or 16 by
the memory of a server, no limit on a desktop computer. `automaticTurnLimit` gives that value. A chosen
value can be above it; low memory still holds a new turn. `agentTaskLimit` is the task limit of an
agent with no limit of its own; `null` is `defaultAgentTaskLimit` (4). A save starts the turns that a
higher limit lets start. `openbot status` shows the limit that runs.

`host-agent-limit-v1` reads and sets the most agents on the host (`openbot-host-agent-limit-v1.json`,
Server Settings › Agent defaults › Agents on this server). `limit` is 1 to 500; `null` is `defaultLimit`
(100). `agentCount` is the number of agents now. A create, a duplicate, an import, a Hermes import and a
transfer above the limit fail with "A host can have up to {limit} agents." (409 on the Team API) or
"A server can have at most {limit} agents.". A lower limit does not remove agents; it only stops new ones.

Releases before `large-agent-lists-v1` decode at most 100 agents in a list. While the host has more than
100 agents, it answers each request of a client without `large-agent-lists-v1` (after the protocol gate)
with 426 `client_update_required`, and closes its event socket with 1008: at the capability
declaration, or at the next event for a socket that was open before. `/v1/compatibility`, an attachment
upload (`POST /v1/attachments`), an attachment delete and a message to an agent stay open: their answers
have no agent list, and the mobile share extension (protocol 9) uses only these to send to an agent.
A share to a channel uses `/v1/channels/commands`, so such a host refuses it; the extension then offers
to open the app, which sends it. The
desktop shows its compatibility screen; the web client, mobile and the browser extension show the error
text. The developer decided on 2026-11-30 to refuse these clients only on a host with more than 100
agents; a host with 100 or fewer agents serves them as before.

`host-personality-v1` reads and sets how the agents of a server talk while they work
(`openbot-server-personality-v1.json`, Server settings → Personality). `natural`, the default, tells
the agents to send short updates between their steps, and the chat shows them as messages.
`classic` keeps the earlier prompt, and the chat keeps those updates in the steps. Any member reads
the style, so each client knows what to show; only an owner or admin changes it. A change unloads the
agents' threads, so the next turn uses the new prompt. A host without the capability reads as
`classic`. Other clients see a change when they open the server again.

`host-shared-instructions-v1` reads and sets the custom behavior of all agents of a server
(`openbot-server-shared-instructions-v1.json`): an `enabled` switch and two texts, **About me**, what
the owner or an admin tells the agents about themselves, and **Rules for every agent**. The **Custom behavior**
switch is in Server settings → Personality → Agents. While it is on, the two text fields open under
it in the same card, and each text saves when its field loses focus. While it is off, the fields are
hidden, the agents get no shared texts, and the texts stay saved for the next time. Each
text has a limit of 8,000 characters. Only an owner or admin reads or changes them in Server settings.
The agents use them in the chats of every member, so a member can learn About me through an agent; the
switch description says this. `developerInstructionParts` adds them after the agent profile, with
`redactPostText`, and tells the agent that its profile and its instruction file win where they differ.
The prompt names the author of About me as the owner or an admin of the server, so the agent does not
take each member who writes to it for that person.
The side question prompt adds them too. A change of the text that agents get unloads the agents'
threads, so the next turn uses the new texts. Instance transfer copies
them. A host without the capability shows no switch, and its agents get no shared texts.

`host-restart-v1` lets an owner or admin restart a self-hosted server from Restart server in the
server menu (desktop and web client) or in Server settings (mobile). Only a host in server mode
(`OPENBOT_SERVER=1`) or a hosted server (`OPENBOT_HOSTED_SERVER=1`) advertises it, because only
there does a service manager start the app again: systemd (`Restart=always` in `openbot.service`)
or the Docker restart policy. The host answers, then quits; it does not use `app.relaunch`, which
would start the app outside `xvfb-run`. Running agent turns stop, as on any restart. A hosted server
on boat still restarts through the account service, which can also wake a machine that does not
answer. A hosted server on a Leaseweb machine (`restartAvailable: false` in the account host list)
uses `host-restart-v1`, and a server on this computer uses `localServers`. A host that does not
answer cannot get the request; then the owner runs `sudo openbot restart`, or asks support for a
hosted server.

`owner-transfer-v1` lets the owner give the server to another OpenBot account from Server Settings ›
Members (desktop, web client and mobile). The owner enters an email; the account service stores a
request in `remote_owner_transfers`, sends an email and an `account-servers-changed` event to that
account, and the new owner accepts or declines in the app while signed in with that email. The
request expires after 7 days, and a new request replaces it. A server with a `hosted_servers` row
(OpenBot hosts it) is refused with `owner_transfer_hosted`, when the request is made and when it is
accepted. Accept changes, in one D1 batch, `remote_hosts.owner_user_id`, the owner membership (the
earlier owner is removed), the member and site limits, the hosted sites and the Slack, Discord,
Telegram and webhook routes of the server, and it raises the auth epoch. A server plan stays with
the earlier owner's Stripe subscription and still counts for the server
(`subscriptionPaysForOwnerSql`) until someone cancels it. The host notices
the change when its account registration gets `host_owner_mismatch` or when a renewed Signal ticket
names another account. It then asks `POST /v2/remote/hosts/:hostId/owner-session` with its machine
token for a session of the new owner, which revokes the session of the earlier owner on the host,
rebinds the owner of its team file and signs in as the new owner. Only a host in server mode that
OpenBot does not host does this, because a desktop app must keep the account of the person at the
computer.
Agents, chats, provider sign-ins, saved keys, Vault logins and browser sign-ins stay on the server.

The account host list (`GET /v2/remote/hosts/`) also sends `pendingIncomingTransfers`: the same
records as `GET /v2/remote/owner-transfers/` (the live pending requests to the email of the caller),
read in the same D1 batch with the `remote_owner_transfers_pending_email` index. The desktop, the web
client and mobile keep the last list and show it in the prompt; they remove a request when it
expires, and they do not call `GET /v2/remote/owner-transfers/` while the host list has the field.
They get a new list each time they load the host list: on the 15-minute check and on each
`account-servers-changed` event. The account service sends that event to the new owner when a
request is made, accepted, cancelled or replaced by a request to another email, and to the earlier
owner on accept and to the new owner on decline, so the other devices of that account remove the
request. An older account service does not send the field; then the clients use
`GET /v2/remote/owner-transfers/` as before. Before the first host list of a session the web client
and mobile show no request, and do not call the route.

`host-key-rotation-v1` lets the owner change the host's key from another device, with the same steps
as Server settings → General → Server key on the host computer (`HostService.rotateIdentityKey`).
The host makes the new key, signs one handover with the current and the new key, and answers with the
new public key only after the account service accepts the handover. No private key leaves the host.
The client does not trust the answer: it reads the server list again and follows the signed handover
from the key that it trusts. The desktop and mobile apps show the time of the last verified handover
to every member, in Server settings → Server key (`hostKeyChangedAt`, `ServerSummary.keyChangedAt` on
desktop). The mobile app reads the server list again when Server settings opens. The host advertises the capability only when it can send a
handover to the account service.

`agent-memory-limit-v1` reads and sets how many memories each agent of the host can keep. It is the
same value as "Memories per agent" in the host's own Server settings. The snapshot gives the limit and
the values that the host permits; the host refuses other values. A change reloads the threads of each
agent, because their instructions state the limit, and the host's window shows the new value in each
agent's memories (`app:agent-memory-limit`). A lower limit deletes no memories. The limit does not
change the 8,192-byte budget of essential memories. Server settings → General → Agents is the only
place that sets the limit, for this computer (`hostAdmin.setAgentMemoryLimit`, local handler) and for a
joined server. App Settings does not show it, so that one name does not have two values.

`memory-review-v1` reads and sets how many completed turns of one conversation pass between two
background memory reviews of the host's agents (`openbot-memory-review-v1.json`; 10, 20 or 40, default
20; `0` is Off). The snapshot gives the value and the values that the host permits; the host refuses
other values. The agent service reads the value at each use, so a change applies from the next turn.
Server settings → General → Agents → Memory review sets it for this computer
(`hostAdmin.setMemoryReview`, local handler) and for a joined server.

`skill-learning-v1` reads and sets what the background memory reviews of the host's agents do when a
chat teaches an agent a skill (`openbot-skill-learning-v1.json`; `automatic`, the default, writes
and installs the skill for that agent; `ask` asks the user in the chat first; `off` does neither).
The snapshot gives the mode and the modes that the host permits; the host refuses other values. A
client shows an unknown mode from a later host as its raw value. The agent service reads the value
at each review. Server settings → General → Agents → Skill learning sets it for this computer
(`hostAdmin.setSkillLearning`, local handler) and for a joined server.

`browsing-memory-v1` reads and sets "Learn from my browsing" (`openbot-browsing-memory-v1.json`,
`{ enabled }`, off by default) at `POST /v1/admin/host/browsing-memory` and
`POST /v1/admin/host/browsing-memory/update` (owner or admin). While it is on, the host records the
pages and the controls that a person uses in an agent tab that they hold, and the next memory review
of that agent reads them (see [browser.md](browser.md)). Turning it off deletes the recorded steps.
A connection without the capability gets `error.team.browsingMemoryUnsupported`. Server settings →
General → Agents → Learn from my browsing sets it for this computer (`hostAdmin.setBrowsingMemory`,
local handler) and for a joined server.

The capability also carries the skill question card (see [providers.md](providers.md#skill-suggestions)).
A skill question message (`itemType` `skill-suggestion:*`) gets `skillSuggestion: { name }` on the
wire. The frozen protocol 9 projection drops it, so the host adds it after the projection, for a
connection that advertises the capability only: in HTTP bodies, WebSocket events, and WebRTC bodies
and event frames (`withSkillSuggestionNames`, `addSkillSuggestionNames`), as `ui-block-vault-v1`
does for Vault requests. The filtered conversation cache key includes the capability. The team
client (`remote-peer.ts`, web) and the desktop joined-server transports
(`team-webrtc-client-transport.ts` for a host on protocol 9, `remote-server-http.ts` and
`remote-server-event-stream.ts` when they advertise the capability) copy the key back after the
frozen decode.
`POST /v1/skill-suggestions/save` (`{ agentId, messageId }` → `{ saved }`) saves the skill of that
question with the host's background writer. A member needs chat level on the agent: a viewer gets
403, and a hidden or missing agent 404. `saved: false` means the host saved nothing; the client then
sends the user's yes. The desktop handler asks a joined host only when it advertises the capability.

`agent-notification-levels-v1` reads and sets the notification levels that the signed-in member chose
on this server, for all of their devices: the level of the whole server (`server`, `null` until they
choose one) and the level of each agent (`all`, `needs-me` or `nothing`; `null` removes it). The host
keeps the levels in `openbot-agent-notification-levels-v1.json`, by member ID; the owner's levels have
the key `owner`, so the desktop app of the host computer and the owner's phones read the same levels. A
member reads and sets only their own levels, and the read leaves out the agents that the member cannot
see. After each change, the host sends `agent-notification-levels-changed` with all of the member's
levels to each connection of that member, and to no other member, so a change on the phone shows at
once on the desktop and the reverse. The owner's levels change in the host store of this computer, so
the desktop app gets the same event from `RemoteServerManager`. Each client also reads the levels when
a server connects; the desktop reads them for each notification too. The server level replaces the level that each device kept for the
server before (the effective level is `server ?? the device level`); the agent level replaces the
server level for that agent (`agentNotificationLevel` in `@openbot/team-client`), in both directions.
A server set to Nothing, or muted on a device, stays quiet for all agents. A mute stays on each device.
The shared switch of the agent (`notifications`) still turns notifications off for every member, because the released Team API carries it. Current clients do not show it in the agent settings any more: the matrix shows such an agent with a "Turn on" button, which sets the switch back on. The
host applies the levels to phone notifications itself (`PushNotificationService`), so phones of every
version follow them. On the desktop, `RemoteServerManager` reports the effective level in each
`ServerSummary`, so the rail, the menus and the island follow it.

`notification-rules-v1` replaces the levels for a member who saves rules. The host keeps the rules in
`openbot-notification-rules-v1.json`, by the same member key as the levels; the levels file keeps its
released format. A member with no saved rules reads rules made from the levels (`saved: false`), and
the host filters that member with the levels as before. When a member saves rules, the host also writes
the nearest levels (`legacyLevelsFromNotificationRules`) and sends both `notification-rules-changed` and
`agent-notification-levels-changed`, so older clients and an older build after a rollback see the
nearest level. A level that an older client writes changes the saved rules
(`applyLegacyNotificationLevel`). Defaults with an older `updatedAt` than the saved defaults do not
replace them. Agent and channel exceptions must name an agent or a channel that the member can see; the
read leaves out the others. With saved rules, the host and the desktop filter each notification by its
kind and device (`notificationAllowed`): the desktop of the host computer and of a joined server with
the device `computer`, the phone with `phone`. A side thread reply (kind `thread`) then also shows on the
desktop. The phone uses the member's away time, or does not wait for the member to be away. The Live
Activity leaves out an agent that sends nothing to the phone, and the level of the phone registration
is not used.

Settings › Notifications is the one place that changes these levels: a matrix of the servers and their
agents (`NotificationMatrix` in `@openbot/ui`, and its own screen on the phone). Server settings have no
notification section on any device; the server menu (desktop and web) and the agent settings show the
current level and open the matrix. A joined server
without the capability keeps the level of each device and shows "This computer only".

`sidebar-pins-v1` keeps the agents and channels that the signed-in member pinned on this server, in
their order, for all of their devices. The host keeps the lists in `openbot-sidebar-pins-v1.json` by
member ID (`SidebarPinStore`); the owner's list has the key `owner`, so the desktop app of the host
computer and the owner's phones read the same list. `set` replaces the list; `seed` saves it only when
the member has no list yet (`updatedAt` is `null`), so the first connect after the upgrade moves the
pins of the device to the host once, and a second device does not replace them. The read leaves out
the agents that the member cannot see, and a save keeps their pins. After each change, the host sends
`sidebar-pins-changed` with the whole list to each connection of that member only. A removed member's
list is deleted. Each client keeps its own copy as a cache: the desktop and the web client in
`localStorage` (`createSidebarPreferences`), the phone in its workspace preferences (`pinOrder`). A
change that does not reach the host stays pending on that device and goes first at the next connect.
The desktop shows agents and channels in one order; the phone keeps that order when it adds or removes
a pin (`phoneSidebarPins`). Workflow pins stay on each phone. A server without the capability keeps the
pins of each device, as before.

`sidebar-folder-pins-v1` adds a second list, `folderItems`, to the same snapshot, `set`, `seed` and
`sidebar-pins-changed` event. A chat in this list shows first in its custom folder ("Pin in folder").
The folder pins keep the folder order, so a drag in the folder moves them among themselves. The list does not name the folder: when the chat moves to another folder, it stays
first there, and in the unassigned section it has no effect. A globally pinned chat shows in the
pinned group only. The host sends `folderItems` only to a peer with the capability. A `set` or `seed`
without `folderItems`, or from a peer without the capability, keeps the current folder pins, so the
desktop app, the web client and the phone of an older release do not erase them. The desktop main
process removes `folderItems` before a save to a server without the capability, and the desktop and
the web client hide the action there. A client also ignores its saved folder pins while the server
does not have the capability. The desktop and the web client keep their copy in `localStorage`
(`openbot:sidebar-folder-pins:v1`). An instance transfer moves the folder pins of the owner and of
each member.

`prompt-cache-ttl-v1` reads and sets how long Claude keeps the prompt cache of the host's agents
(`openbot-prompt-cache-ttl-v1.json`; `5m` or `1h`, default `5m`). With `1h` the host starts each
Claude process with `ENABLE_PROMPT_CACHING_1H=1`. Claude Code reads this flag before its subscription
rules, so subagents and a subscription that uses extra usage also get 1 hour. With `5m`, the default, it
sets nothing, so Claude Code uses its own choice: 5 minutes with an API key, 1 hour for the main thread of a
subscription within its limits. A `promptCacheTtl`
in the Claude settings or `CLAUDE_CODE_PROMPT_CACHE_TTL` on the host still wins. A change applies to
the next Claude process, not to a running one; an idle thread starts a new process when it resumes.
The Cache section of the Claude page in Server settings → Providers sets it for this computer and
for a joined server.

`claude-compact-window-v1` reads and sets the size at which Claude Code compacts the chats of the
host's agents (`openbot-claude-compact-window-v1.json`; `tokens` is a whole number from 100,000 to
1,000,000, or `null`; without a saved file it is 200,000). With a size the host starts each Claude process with
`CLAUDE_CODE_AUTO_COMPACT_WINDOW` set to it. Claude Code reads this variable before the
`autoCompactWindow` of the Claude settings, and lowers it to the context window of a smaller model.
The 200,000 default keeps the chats of agents small: Claude Code's own size on a 1M model is 400,000.
With `null` (the "Claude Code default" choice) it sets nothing, so Claude Code uses its own size for each model, and the Claude settings
and the environment of the host still apply. An environment value of the agent still wins. Automatic
compaction stays on. A change applies to the next Claude process, not to a running one. The Context
section of the Claude page in Server settings → Providers sets it for this computer, for a joined
server, on the web client and in the mobile app.

`context-compaction-sizes-v1` (protocol 10) reads and sets the context size of each provider that
OpenBot compacts: `POST /v1/admin/host/context-compaction-sizes` with `{}` answers
`{ sizes: [{ provider, tokens }] }`, and `POST /v1/admin/host/context-compaction-sizes/update` with
`{ provider, tokens }` sets one and answers the full list. Owners and admins only. The providers are
`claude`, `codex`, `opencode`, `antigravity`, `pi`, `inception`, `deepseek` and `openrouter`; other
providers get 400. `tokens` is a whole number from 100,000 to 1,000,000, or `null`. The Claude size
is the `claude-compact-window-v1` value: Claude Code compacts by itself. The other sizes are in
`openbot-context-compaction-sizes-v1.json` (`{ version: 1, sizes: { <provider>: tokens } }`). A
provider without a saved size uses 200,000; `null` is the model limit. OpenBot compacts a chat when
its context reaches 80% of `min(model context window, size / 0.8)`, so at the size. The context
meter shows that share as `autoCompactAt`. A change applies to the next usage report, without a
restart. The Context section of each of these provider pages in Server settings → Providers sets it
for this computer, for a joined server, on the web client and in the mobile app. A client gates
the section for a provider other than Claude on this capability; with only
`claude-compact-window-v1` it shows the Claude section only. Instance transfer copies the sizes of
the other providers.

`media-approval-credits-v1` reads and sets the credit approval limit of the host's agents
(`openbot-media-approval-credits-v1.json`; `credits` is a whole number from 0 to 100,000, default 50).
When one `generate_image` or `generate_video` call of an agent costs more OpenBot credits than this
limit, the user must approve it. With 0 the user approves each paid call. A change applies
to the next call. The same file keeps `imageModel` and `videoModel`: the model that a call uses when
the agent names none (without them, `gpt-image-2.6` and `seedance-2.5`), `agents` and `askWhenBlocked` (both default true; a file without them reads as
true). When `agents` is false, or the balance is less than the price, the call holds and the chat shows
a credits hold card: the agent waits until the user buys credits, turns `agents` on, skips, or selects
"Don't ask again". The card continues by itself when the balance becomes enough. All held calls of one
turn share one card. When `askWhenBlocked` is false, or the member who started the turn muted the
asks (`openbot-credit-asks-muted-v1.json`), the call does not hold and the agent says that it skipped
the step. "Don't ask again" from an owner or an admin sets `askWhenBlocked` to false; the "Ask when
credits are needed" switch in Server settings → Agents, on desktop, the web client and mobile, sets
it again. From a member it mutes only that member. The button tooltip and the toast after the click
name the scope. The owner or admin toast names the switch. Both toasts have Undo. On desktop
and the web client, open Credits → Credit settings for the "Ask when credits are needed" switch.
For an owner or an admin it sets `askWhenBlocked`. For a member it sets that member's mute
(`media/muted/read` and `media/muted`). It shows only when the host has `media-approval-choice-v1`. The "Agents can use credits" switch in
Server settings → Agents and in Credit settings sets it. The rail item turns
grey while it is off. The Credits card of Server settings → Agents sets the limit for this computer,
for a joined server and on the web client; Server settings → Agents of the mobile app sets it too. An
owner or an admin sets a default model with "Set as default" in the approval card. An instance
transfer moves the file with the other server preferences; it does not move the muted members file.
The desktop and web chat, channels, agent thread views and tasks view, the in-window dock chat and the
browser island in the chat show the hold card; after Turn on, the Credits rail item reads the new
`agents` value without a reload. The hold card checks the balance available for the active server.

The Credits badge and menu show the same balance. Buy in the menu selects that account or server.
The account service marks a server with `personalCredits` only if the original owner is its
only active member and has no other active membership. A transfer ends this access because the
previous computer can still have the host credential. For a personal server the menu shows the personal
balance first. If only the server has credits, the menu shows its balance. If both have credits,
the menu shows each balance separately. A client without this flag keeps the two balances separate.

The server uses its own credits first if they cover the full request. Otherwise a model with a
welcome route can use the owner's welcome credits. Only a personal server can also use the
owner's paid credits. The service checks current memberships for each new hold. One balance
must cover the request. Switching servers does not transfer credits. Only the owner can move
credits between the personal account and the server.

The screen dock and the browser island overlay run in the helper window. It has no credits
balance, so they show the generic approval card. The mobile app shows a credits hold as a plain
approval card. Allow continues when the balance is enough. Decline skips the call.

`media-approval-choice-v1` lets the approval card of the desktop and the web client show the request
of a media approval: the model picker with prices, and chips for aspect, resolution, duration and
sound. Each member who can chat with the agent can change them before Allow. The mobile app shows the
plain Allow card.

`provider-environment-v1` reads and sets the variables of one provider of the host (see
[Provider variables](providers.md#provider-variables)): names and plain values in
`openbot-provider-environment-v1.json`, sensitive values in the encrypted provider key file. A read
gives a sensitive variable with an empty value and `stored: true`. A change restarts the provider when
its turns end, and an agent's own process before the agent's next turn. The Environment section of each
provider page in Server settings → Providers sets them for this computer, for a joined server, on the
web client and in the mobile app. Instance transfer does not copy them: the sensitive values are
encrypted for this computer.

`model-visibility-v1` reads every model that one provider of the host lists, and sets which of them
the model picker shows. The file `openbot-model-visibility-v1.json` keeps, for each provider, only the
models that an admin turned off (`hidden`); the picker leaves them out. Every other model shows, so a
new release shows after an admin edits the list too. The default below puts a model in the main list
or under Older models; an admin cannot move a model between them. `shown: null` on the update route
resets a provider, and the settings route's `changed` tells the Models section to offer the reset. A
choice for a model that the provider does not list now stays in the file.

A model that an admin turned off stays in the model list while an agent of the server uses it, as its
model, its next or return model, or a backup model. `model-visibility-v1` gives no sign of this, so a
released client shows it in every picker. The host marks it `kept`, and `model-visibility-kept-v1`
lists it: the picker then shows it only where it is the value, such as the picker of the agent that
uses it (#12582).

The main list uses the models.dev copy in OpenCode's cache. When a provider lists 12 models or fewer,
it folds only a model that the list has a newer model of the same family for, such as `claude-opus-5`
next to `claude-opus-5-5`. A longer list shows, for each service, such as `anthropic` or
`openrouter`, the newest model of each of the newest model families (12 families in total, and at
least 4 for each service). A family more than 120 days older than the newest family of its service
is a past generation and goes under the fold. It skips deprecated models, models that do not write text,
and models with no tool calls. OpenCode ids are models.dev keys (`openai/gpt-6.1-sol`); Hermes ids
put a `:` after the service (`nous:openai/gpt-6.1-sol`). For a service that models.dev does not list,
such as `nous` or `openai-codex`, the model name finds the release, with a dot read as a dash. A
variant suffix, such as Kimi's `,thinking`, gets the release of its model. A model that models.dev
does not have is in the main list only when no model of its service is in models.dev, as with a
custom endpoint. So a `-fast` or `-flex` service tier goes under the fold.

The model list that the host gives to this computer leaves out each model that an admin turned off,
and gives each other model that is not in the main list `listing: "older"`. The picker folds those models under
an Older models row at the end of each provider's list; a search shows them too. A model in the main
list that models.dev released less than 7 days ago gets `listing: "new"`, and the picker labels it
New. The host keeps each model that an agent uses, goes back to, moves to next, or keeps as a backup
in the main list, also when an admin turned it off, and never moves an agent to another model. Agents, tools, automations and the
backup model switch still reach every model. The released model list of the Team API does not carry
`listing`: it gives the main and older models in one list, as before. Every member reads the listing
of each model from the `listing` route, and a joined client merges it, as it merges the fast tiers of
`agent-fast-mode-v1`. The settings and update routes are for an owner or admin. The Models section of
each provider page in Server settings → Providers sets the list for this computer and for a joined
server. A change sends a `status` event, so each client reads the model list again.

`provider-default-v1` reads and sets the provider, and the model beside it, that a new agent of the
host starts on when its creator chooses none. It is the setup choice of the host (`openbot-setup`
file, `preferredProvider` and `preferredModel`): a set writes the file and calls
`AgentService.setPreferredProvider`, as the local Settings save does. A read gives the provider that
`AgentService.preferredProvider` uses now, so a host before its setup choice reads `codex`. A
provider that the client's protocol does not show reads as none (`provider: null`), and the host
refuses to set it. The phone's Server settings → Providers sets it. The desktop sets it only for this
computer. A remote set also sends the new setup to each window of the host (`app.setupState`), so
its Settings show the change at once.

`claude-api-key-v1` has no routes. It tells a client that the host reads the key that the released
`providers-v1` key routes save for `claude`. The host keeps the key as a Claude account with the
fixed id `CLAUDE_API_KEY_ACCOUNT_ID`, which `provider-accounts-v1` lists as any other account, so an
older client can select it too. The agents on it start with `ANTHROPIC_API_KEY` and their own
`CLAUDE_CONFIG_DIR`, and Anthropic bills each request to the key. The provider's own sign-in first
checks its claude.ai login without the key. Only when it has no login does it use the key; it then
reports the account type `claude-api-key`, and the host hides the key account row, because each
agent already uses the key. A removed key removes its account and moves its agents to the own sign-in.
A removed account with a saved key comes back at the next account check. An added account never gets
the key. An older host saved the key but did not use it, so a client shows the Claude key only when
the host advertises the capability.

`codex-api-key-v1` has no routes. It tells a client that the host logs Codex in with an OpenAI API
key that the released `apiKeySet` route of `providers-v1`, `-v5` or `-v8` sends for `codex`, as
`codex login --with-api-key` does on this computer. Codex keeps the key in its own login, not in the
OpenBot key store. The released agent status does not carry the login type, so `apiKeyState` for
`codex` answers from that login: `saved` while Codex runs on a key. `apiKeyClear` does not remove the
login, as on this computer. OpenAI bills each request to the key. The ChatGPT sign-in and the sign-out
replace the key.
An older host saved the key but did not use it, so a client shows the Codex key for a joined server
only when the host advertises the capability.

`host-update-v1` runs the same update as the host's own Settings. `src/main/requested-update.ts`
keeps the schedule in memory: who asked, and whether the restart waits until
`describeRestartReadiness` reports no running work or happens as soon as the update is ready. The
host user can turn the routes off with "Allow updates from server members" (`openbot-update-preference-v1.json`,
default on) and can cancel a restart that waits. The host still advertises the capability when the
setting is off, so the client can show why. A Host Manager tenant refuses the routes. The client
reads the status again every second while a check, a download or a restart runs. An admin can also
set the host's automatic download and automatic install when idle through the settings route; an
automatic install is a schedule with no requester.

`server-update-flow.tsx` reads the update status once on each connection of a member with update access.
The sidebar header then shows an update button next to the server name. Each time the user enters a server
that has a new version, the update dialog opens again; it stays closed on a reconnect to the same server. The dialog confirm calls `start`, which downloads and restarts in one call. The
dialog reads the status while the update runs and follows the connection until the host is back with
the new version. A hidden dialog keeps a notice with the live status, also after a server switch on desktop; entering the server then does not open the dialog again. The web client reads only the connected host, so it stops following the update when the user leaves that server; the header button shows the update again on return. A host that still waits to restart after a connection drop did not restart. All members get the `host-restart` event
(`waiting`, `restarting`, `none`) from the host's event stream, and the host sends the current state
again when a client declares the capability. Like `channelEvent`, the event skips the frozen v1-v3
event encoders at each hop (host peer, client transport, `remote-peer.ts`, SSE stream). A client that
loses the host while a restart waits treats it as the restart: desktop keeps the fast WebRTC retry
instead of the `host_unavailable` wait for 10 minutes, and web tries again every 5 s for 3 minutes.
`host-restart-toast.ts` shows the notice until the host is back, for 10 minutes at most.

### Server recap

`server-recap-v1` adds `POST /v1/recap` (`team-protocol/server-recap-v1.ts`, body `{ year }`). It is
a passive route, and every member can read it. Each member gets a recap of their own use, not of the
whole server. The host reads it from the host database in the usage report worker
(`src/backend/database/server-recap.ts`):

- Messages: the agent chat messages of the person (`senderMember` in `projection_thread_messages`,
  with no routine, welcome, channel or chat app thread messages) and their channel posts (`author.id`
  in `projection_channel_messages`). They give `userDaily`, `hourly` and `dayparts`.
- Turns: the turns that these messages started. A chat message gives its `turn_id`, and a channel
  post gives the `turnId` of each assignment with that post as `requestMessageId`
  (`projection_channel_assignments`). Agents and models come from the `turn` rows of these turns in
  `agent_usage_activity`, and tokens from their `agent_usage_records`. `daily` is the messages of
  the person plus the agent replies (`assistant` rows) in these turns. The deck counts messages,
  active days, weeks and the busiest day from `userDaily`.
- Routines have no owner, so the recap counts the successful runs of the routines of the agents that
  the person had turns with (`projection_routine_runs`) and of the channels where the person posted
  (`projection_channel_routine_runs`).

On the local desktop, the person is the signed-in reader (`channelActor`) or the signed-out `local`,
and agent chat messages with no `senderMember` count too. Through the Team API, the person is the
member of the session. When that member is the host's signed-in reader, the host owner on a joined
client, the route uses the local person, so the messages typed on the host count too. The edition is
`SERVER_RECAP_EDITION` in `ipc-server-recap.ts`: the 2026 recap starts on 2026-08-01, ends today or on
2026-12-31, and the client shows it until 2027-02-01. Days and hours use the server timezone of
`host-timezone-v1`, else UTC. The host reads the recap without each agent that the client protocol
does not show: its turns, replies, models, tokens and Routines do not count. One worker read scans
the message tables once and makes the recap of each member that is not disabled, and of the person
who asks (`readServerRecaps`). The host keeps this batch for 15 minutes for the same timezone and
hidden agents, so more members do not add more scans. One read runs at a time, so clients that ask
together after a restart share one batch. When the worker fails, the request fails and the client
tries again later; the recap does not run on the main thread. Another year gets 400
`serverRecapUnavailable`, and a client without the capability gets 400 `serverRecapUnsupported`. The
recap goes only to the member's client. The share card is a PNG that the client draws and downloads,
and Post on X opens an X draft with the card text in the browser; the person sends it. Download video
records a 15-second 1080 × 1920 animation of the recap on a canvas with `MediaRecorder`, in real
time, and downloads it as MP4, or as WebM when the browser cannot record MP4
(`packages/ui/src/features/wrapped/wrapped-video.ts`). The button is hidden when the browser has no
`MediaRecorder`. A switch on the card removes the agent and Routine names from the card, the video
and the text.

The desktop app (`features/wrapped/`) and the web client show a sidebar card and a Server menu row
only while the edition is open, the selected server has the capability, and the person used it on at
least 3 days before today in the server timezone: 3 days of `userDaily` with a message
(`recapShownFor` in `wrapped-story.ts`). The client loads the recap to decide, so neither entry shows before the recap
loads or when it fails to load. The client tries a failed load again after 5 minutes, and loads a
recap again after 1 hour, on window focus or on a 5-minute timer. Dismiss hides the card for that server and edition in local storage.
The menu row stays.
The deck and its cards are shared UI in `packages/ui/src/features/wrapped/`. Mobile does not show the
recap yet. The video records in real time with `requestAnimationFrame`, so it stops while the window
is hidden and jumps when the window shows again.

### Roles

`agent-access-v1` limits the agents that a member can use. Its routes are `/v1/agent-access` and
`/v1/agent-access/set`, not `/v1/admin/...`, because each member reads their own levels there. Each
agent has one of four levels for a member:

| Level | The member can |
| --- | --- |
| `none` | Not see the agent. The host treats it as hidden for that member: its list, events, push and Live Activity leave it out, and its routes answer 404. |
| `view` | Read the agent's conversations and files. Each write answers 403 `error.team.agentViewOnly`. |
| `chat` | Also send, react, interrupt, edit the queue, ask a side question, reset the context, use tasks, and answer the agent's prompts, approvals and browser requests. |
| `manage` | Also change the agent's settings, routines, memories, skills and publication (403 `error.team.agentManageDenied` below it). Delete stays admin only. |

The **Everyone** role holds a level for each agent, `manage` for an agent that it does not list. A
custom role holds a name, a level for each agent (`none` for an agent that it does not list) and its
member IDs (`TeamMemberSummary.id`). A member gets the highest level of Everyone and of each role that
names them. An owner or an admin always gets `manage`. So a server with no roles works as before, and
a new agent is open to every member until an admin closes it.

An agent that works for a member keeps to the member's levels too. In a turn that a member's message
started, `list_agents` lists, and `send_message` reaches, only the agents where the member has `chat`
or more (`OpenBotToolRouter.#reachableAgents`). An agent that the member cannot use reads as an
unknown id, so the refusal does not name it. The message that such an agent sends to another agent,
its automatic result, the note about a failed request, its interrupt notice and a task that it starts
keep the IDs of those members (`requesterIds` in the stored message), so each next agent in the chain
keeps to the same levels. The field is optional JSON in `message_json`: there is no migration, and an
older build ignores it. This is a routing rule for the OpenBot tools, not a wall between agents: an
agent with Full access can still read the files of other agents on the host.
`scripts/agent-message-access-e2e.ts` checks these rules.

The host keeps the roles in `openbot-agent-access-v1.json`, by server ID (`src/main/agent-access-store.ts`).
It is a preference file, not the database: there is no migration, and an older build ignores it, so a
downgrade keeps the roles. A file that does not decode closes every agent to members until the next
save. Nothing goes to the account service. An owner or admin reads the whole set; a member reads only
`mine`. A save sends the whole set with the revision that it read, and the host answers 409 when another
admin saved after it; the client then reads the set again. A save changes only the levels of the agents
that the admin can see, and drops the levels of deleted agents. A duplicated agent gets the levels of its
source before the copy shows to clients, so a copy does not open memories that the source closed. The host removes a member from each role when the member leaves, and after
each change it sends `agent-access-changed` and a new `agents-changed` to each connection, so the agent
lists of members change without a reload.

Server settings → Roles (`ServerRolesSection.tsx`, `@openbot/ui/features/servers/ServerRoles`) edits the
set on desktop and web. The role menu of each member row on the Members page sets the server role
(Member or Admin, through the same confirmation as before) and the custom roles. The tab shows for the
local server and for a joined server whose host advertises the capability to an owner or admin.

Known limits:

- The composer does not show that a `view` agent is read only; the host refuses the send.
- `GET /v1/attachments/:id` does not check the agent of the attachment.
- Channel messages of an agent that a member cannot see stay in the channel. A send to a channel does
  not check the levels of the agents in it; only a save that adds an agent checks `chat`.
- The member levels of an agent's turn apply only to `list_agents`, `send_message` and the work that
  they start. `send_to_channel` and channel work, `read_agent` and the other tools that take the id of
  another agent, and the turn that a wait opens when it wakes do not use them.

### Audit log

`server-audit-v1` lets an owner or admin read the changes to the access of the server, newest first:
a member joined, left, was removed, or got another server role; a role was made, renamed or deleted;
a member was added to or removed from a role; and the level that a role or Everyone got for an agent.
Its one route is `POST /v1/admin/host/audit` (`route-server-audit.ts`). `requireAdmin` is the only
gate, so a member gets 403. A client that does not send the capability gets 400
`error.team.serverAuditUnsupported`. The capability is in the protocol 9 list only, because the
protocol 7 and 8 lists are full.

Each entry keeps the names of the time of the change, so a removed member or a deleted agent keeps its
name, cut to 200 characters. `actor` is the member who made the change: the admin of a Team API
request, the owner of this computer for a local change, the member for a member who leaves, and null
for a join. A member update or removal gives the actor only to the changes of that member; other
changes that the same directory sync finds have a null actor. A client leaves out an entry whose
`kind` it does not know, so a later kind needs no new capability.

The host keeps the log in `openbot-server-audit-v1.json`, by server ID (`src/main/server-audit-store.ts`),
with the newest 500 entries of each server. Like the roles file it is a preference file: no migration,
and an older build ignores it. A file that does not decode reads as an empty log, and an entry that
does not decode is left out. The next write removes those entries, so a downgrade loses the entries
of a kind that the older build does not know. A failed write only logs; it never stops the change.
The roles store records each save that changes the revision (`agentAccessAuditChanges`), except the
levels of an agent that was deleted. `HostService` compares the stored members before and after a
member update, a removal, and each account directory sync (`memberAuditChanges`). One member read
or change runs at a time, from the read of the directory to the audit entry, so a slow read cannot
apply an older list after a newer one. A join keeps the time when the membership was made.

Server settings → Audit log (`ServerAuditSection.tsx`, `@openbot/ui/features/servers/ServerAuditLog`)
shows the log on desktop and web, with a filter by kind and a search. The tab shows for an owner or
admin of the local server and of a joined server whose host advertises the capability. It reads the log
again each time it shows.

On the phone, Server settings → Audit log (`apps/mobile/src/features/servers/screens/server-audit-screen.tsx`)
shows the same log, with the same filter and a native search bar. The row shows for an owner or admin
of an online server that advertises the capability (`canReadServerAudit`). The page reads the log
over the Team API (`getHostAuditLog`) each time it opens, and keeps no copy.

Known limits: a host with no account directory records no join from a local-store invite, and the log
has no page or date filter.

### Company sign-in

Company sign-in connects one server to the company's OpenID Connect provider (Entra ID, Okta, Google
Workspace or another one). The account service does all provider work
(`apps/auth-api/src/server/company-sign-in.ts`); the host and the clients see only OpenBot sessions.
Migration `0047_company_sign_in.sql` adds the tables. SAML is not supported.

Setup is desktop only: Server settings → Members → Company sign-in (`ServerCompanySignInSection.tsx`),
for the owner. The owner routes are `/v2/remote/hosts/:hostId/company-sign-in`, `.../test` and
`.../scim-token`. The dialog sends the issuer, the client ID, the client secret and the domains, and
starts a test sign-in at the provider. Only a test that passes saves the values. The rules:

- A domain belongs to the first server whose test passes with it. Public mail domains (`gmail.com`
  and others) are refused.
- A production account service also needs the TXT record `_openbot.<domain>` with the value of the
  server. A development API does not check DNS.
- The issuer field also accepts the metadata URL (the issuer with `/.well-known/openid-configuration`)
  and an Entra ID tenant domain. The discovery document can give an issuer on the same origin, such as
  the tenant ID form; that issuer is saved and checked in tokens. Entra ID `common` and
  `organizations` are refused, because their issuer is a placeholder that no token has.
- All Google accounts have the issuer `https://accounts.google.com`. For it, the token must also have
  an `hd` claim (the Workspace domain) that is one of the domains. A personal Google account with a
  company email has no `hd`, and is refused.
- The client secret is encrypted with `COMPANY_SIGN_IN_SECRET` (32 bytes or more). Never change this
  value: it makes the saved secrets unreadable. Without it, the routes answer 503
  `company_sign_in_not_configured`, and everyone signs in with an email code.
- When the connection is on, an email code for its domains answers 409 `company_sign_in_required`,
  and the client goes to company sign-in.

Sign-in routes are `/v1/auth/company/start`, `/callback` and `/exchange`. The flow uses PKCE twice:
once between the account service and the provider, and once between the app and the account service.

- Desktop (`src/main/company-sign-in-browser.ts`): the main process opens a loopback listener on
  `127.0.0.1`, opens the provider page in the user's browser, and gets a one-time code (2 minutes)
  at the listener. It exchanges the code and its verifier for an account session.
- Web `/app`: `POST /api/browser/company/start` keeps the state and the verifier in the HttpOnly
  `__Host-openbot-company` cookie (10 minutes) and opens the provider in the same tab.
  `GET /api/browser/company/return` exchanges the code, sets the `__Host-openbot-web` session cookie,
  and answers 303 to `/app`. The cookie stops a login CSRF.
- Phone (`signInMobileWithCompany` in `apps/mobile/src/features/auth/api/mobile-auth.ts`): the start
  names the return `openbot://company-sign-in` (`MOBILE_COMPANY_SIGN_IN_RETURN`), which only a
  sign-in start accepts, not a test. `openAuthSessionAsync` opens the provider page and takes the
  return, and `+native-intent.tsx` ignores another copy of the link. The app gives the code, its
  verifier and its device to `POST /v1/mobile-auth/company/exchange`, which makes a mobile session
  (`mobile_auth_sessions`, no host) and replaces the earlier session of that device. The stored
  session has the marker `signIn: "company"`. A custom scheme is not private on Android, so the
  verifier, not the link, proves the app.

The provider's subject is linked to an account (`company_sign_in_identities`). A first sign-in uses
the account with the same email, or makes a new one. When the ID token has no `email`, the service
uses `preferred_username` (Entra ID). A claim `email_verified: false` is refused.

A person who finishes company sign-in joins the server as `member` with no invitation
(`RemoteControlPlane.joinByCompanySignIn`). The join uses the same seat checks as an invitation: the
member limit of the server and the license users of the owner. The rules:

- A revoked membership (the owner removed the person, or the person left) stays revoked at sign-in.
- With no free seat, the sign-in still gives a session, the join does not occur, and the Worker logs
  a warning with the host ID.
- A join ends the earlier remote sessions of the person on that server and sends
  `account-servers-changed`, so the clients of the person show the server.

SCIM 2.0 (`/scim/v2/Users`, `company-sign-in-scim.ts`) supports what Entra ID and Okta send: list
with the filter `userName eq "…"`, create, read, and PATCH, PUT and DELETE of `active`. The bearer
token starts with `obscim_`, shows once, and D1 keeps only its hash. Other attributes belong to the
OpenBot account and do not change. `active` accepts the strings `"True"` and `"False"`. Off, and
DELETE, end every session of the account, spend its open email and company sign-in codes, and revoke the membership. A
create for a person who exists sets `active` as a PATCH does. Off → on joins the person again,
also after that revocation. A repeated on does not change a membership that the owner revoked.

The hourly retention task removes flows after 10 minutes, and codes after they expire or are used.

Known limits:

- The local development host reads its members from its team file, not from D1, so the desktop
  Members list in `bun run dev` does not show a company sign-in join. Check D1 or the
  `/v2/remote/hosts` list of the person.
- The mobile app signs in with a company account, but has no setup.
- No full sign-in with a real Entra ID tenant has been made. Discovery, the authorize parameters and
  the token request were checked against the live Microsoft endpoints with a fake application.

### Webhook routines

A webhook belongs to its routine. The host keeps the trigger, the encrypted secret, and receipts in
SQLite. D1 keeps only the route ID, the host, and the owner account.
Signal sends each signed request to the connected host without a cloud queue. All `events-v1`
routes need a host administrator. See [Webhook routines](events.md) and the
[webhook guide](../webhooks.md).

## Desktop server notifications

Each desktop profile stores muted server IDs in `servers.json`. `RemoteServerStore` saves a
mute change before publishing it. These preferences survive restart, re-login, and host-list
reconciliation. The server context menu controls mute for local and remote servers.

`renderer-forwarders.ts` continues to deliver live events for muted servers, but suppresses
system notifications. Remote notification content uses the source server's agent list. Both
server mute and per-agent notification settings apply. Unread state is unchanged. The iPhone app
has its own level and mute for each server, which the host applies to the notifications it sends to
that phone (see [iPhone notifications](channels-and-messaging.md#iphone-notifications)). Mute
settings are not synchronized between devices.

## Billing

Billing is per server. One account can pay for several servers; each server has its own Stripe
subscription. The Account Worker (`apps/auth-api/src/server/billing-service.ts`) talks to the Stripe
REST API with `fetch`; there is no Stripe SDK. The plan catalog in `packages/contracts/src/billing.ts`
holds the plan IDs, storage, member and site limits, relative speed and lookup keys, and no amounts. The amounts are six Stripe Prices with the lookup
keys `openbot_{plan}_{interval}`. `bun run api:stripe:bootstrap` (`scripts/stripe-bootstrap.ts`)
creates them and the Customer Portal settings.

- The add server dialog starts a plan. The hosting service
  (`apps/auth-api/src/server/hosted-billing.ts`) makes the Stripe customer before the Checkout, so
  two open Checkouts use one customer. The Checkout sets the subscription metadata
  `openbot_user_id` and `openbot_server_id` (`BILLING_METADATA`). The billing service calls the
  `onSubscriptionSynced` hook after each subscription sync; the hosting side uses it to provision,
  stop and resume servers, so billing does not know about boat. See
  [hosted servers](../hosted-servers.md#lifecycle). The webhook links a new Stripe customer to the
  account from `openbot_user_id`. It never moves a known
  customer to another account, and it skips a subscription that names no account.
- Desktop Settings → Billing and the web Billing dialog render `@openbot/ui/features/billing`: one
  row for each open plan, with the server name, the plan, its price, and its renewal controls.
  Hosted plans support cancellation that keeps data, Keep server, and explicit deletion now or
  after the paid period. A stored deletion date and subscription ID drive the cron; a fresh
  terminal Stripe state and a per-server operation lease guard deletion. See
  [server deletion](../hosted-servers.md#billing-and-server-deletion). The price is the list price of the Stripe Price in the subscription's currency (from
  `currency_options` when that is not the Price's base currency), before discounts and tax. The
  webhook stores it with the subscription. The
  account button opens the Customer Portal for the payment method and invoices.
- Desktop calls the `billing` IPC group; the main process gets a Customer Portal URL from the Worker,
  checks that it is a `billing.stripe.com` page, and opens it with `shell.openExternal`. The IPC takes
  no URL. The web client does the same check before `location.assign`. Checkout URLs get the same
  check for `checkout.stripe.com` (`isStripeCheckoutUrl`).
- VAT does not use Stripe Tax. The seller is in Poland and is not in the EU One Stop Shop
  (`apps/auth-api/src/server/billing-tax.ts`). Before a server or license Checkout, the client saves
  the billing country and an optional EU VAT ID with `GET`/`PUT /v1/me/billing/details` (desktop IPC
  `billing:get-details`/`billing:set-details`, shared form `BillingDetailsFields`). The Worker keeps
  them on the Stripe customer: the address country, an `eu_vat` tax ID and `tax_exempt`. While no
  country is saved, the `GET` adds `suggestedCountry`, the Cloudflare `CF-IPCountry` of the request
  (not `XX` or `T1`). The form starts on it; only the country that the buyer sends is saved.
  - A buyer in Poland, and a buyer in another EU country with no valid VAT ID, pay Polish VAT: the
    Checkout and the license split subscription get the `default_tax_rates` of the Tax Rate with the
    metadata `openbot_vat=pl_standard` (`VAT_TAX_RATE`, made by `api:stripe:bootstrap`).
  - A VAT ID of another EU country gets reverse charge (`tax_exempt=reverse`, no Tax Rate) only after
    the EU VIES REST service confirms it. An unknown ID returns 400 `vat_id_invalid`. When VIES does
    not answer after its tries, or blocks the VAT ID or the caller, the `PUT` still saves the country and the `eu_vat` tax ID, but not as confirmed: the
    buyer pays Polish VAT, the reply and the next `GET` have no VAT ID, and the operator alert
    (`HOSTED_POOL_ALERT_WEBHOOK_URL`) gets a "VAT check" line with the customer and the VAT ID. The
    operator checks the ID and can set reverse charge, or the buyer saves the ID again. When Stripe's
    own check later marks the saved `eu_vat` ID `verified`, the next Checkout also gets reverse charge. An ID that was
    confirmed before for this customer (by VIES, or `verified` by Stripe) keeps reverse charge, also with
    an alert. The Worker tries VIES up to 3 times in
    20 seconds (9 seconds for each try), and checks again without `VIES_REQUESTER_VAT_ID` when VIES
    refuses it. It stops at once when VIES blocks the VAT ID or the caller (`VAT_BLOCKED`,
    `IP_BLOCKED`). Desktop and the web client wait 30 seconds for this `PUT`. The optional setting
    `VIES_REQUESTER_VAT_ID` (the seller's VAT ID) makes VIES return a consultation number, which the
    customer metadata `openbot_vies_request` keeps as proof.
  - A buyer outside the EU (also the UK, Norway and Switzerland) pays no VAT.
  - A `PUT` of new details also sets the Tax Rate of each open subscription with the metadata
    `openbot_vat_treatment`, so that the next invoice of a plan that runs gets the new VAT. Checkout,
    the license split and `scripts/stripe-vat-migrate.ts` write that metadata. A plan from before VAT
    has none and keeps its tax. The buyer declares the new country with no proof, so each subscription
    whose VAT treatment changes writes a log line and sends a [pool alert](../hosted-servers.md#pool-alerts)
    with the customer, the subscription and the two countries.
  - A customer with no country (a client from before this step) gets a Checkout with Stripe Tax
    (`automatic_tax`, tax ID collection) and no VAT metadata, as before. With the Worker setting
    `BILLING_COUNTRY_REQUIRED=true` it gets 409 `billing_country_required` and must update. Production
    sets it in `wrangler.jsonc` since desktop 0.72.0; run `scripts/stripe-vat-migrate.ts` once more
    after the deploy, for plans that older clients bought with Stripe Tax before it. Checkout requires the billing address; when its country differs from the saved
    one, the webhook writes a log line and sends a [pool alert](../hosted-servers.md#pool-alerts)
    with the Checkout session ID and the two countries.
  - Consumers in other EU countries pay Polish VAT only below the EU limit of EUR 10,000 a year.
    `BillingOss` (`apps/auth-api/src/server/billing-oss.ts`) keeps the net euro amount of each paid
    invoice of such a consumer in D1 (`billing_vat_oss_sales`) and sends one pool alert for a year at
    EUR 9,000 (`billing_vat_oss_alerts`). It converts other currencies with the ECB rates of
    `BillingUsd`. Refunds do not lower the total.
  - `scripts/stripe-vat-migrate.ts` (a dry run by default; `--apply`, `--live`) moves the existing
    subscriptions from Stripe Tax to the Tax Rate. A customer with no country, or in another EU
    country with an EU VAT ID that no check confirmed, keeps Stripe Tax and is named for a manual check.
- The change and cancel actions open the Portal flow of one subscription. The Worker first checks
  that the subscription belongs to the account.
- The server name comes only from a `remote_hosts` row that the same account owns. A plan whose
  server was removed stays in the list, because Stripe bills it until the account cancels it.
- The webhook (`/v1/stripe/webhook`) checks the Stripe signature, records the event ID to ignore a
  repeat, and gets the subscription from Stripe again before it writes the D1 row. So the order of
  events has no effect.
- Without `STRIPE_SECRET_KEY` billing is off: the state is `available: false`, and the Portal route
  and the webhook answer 503.

Rule: plan limits read `getServerEntitlement` (`apps/auth-api/src/server/billing-entitlement.ts`)
only. It decides which statuses and grace periods give a server a plan, and it counts a plan only
for a server that the paying account owns. Do not read `billing_subscriptions` or a Stripe status in
another place.

### Commercial license

The license is a second Stripe product next to the server plans
(`packages/contracts/src/license.ts`). One account has at most one open license. Its subscription
quantity is the number of users. There are two tiers, Starter and Team. Each tier has a monthly and a
yearly price, and each of these has a bundle price for an account that pays for a hosted server. That
gives 8 Stripe prices (`LICENSE_PLANS`):

| Plan | Lookup key | Month (EUR) | Year (EUR) | Users |
| --- | --- | --- | --- | --- |
| Starter | `openbot_license_starter_{month,year}` | 10 | 96 | 1 |
| Starter bundle | `openbot_license_starter_bundle_{month,year}` | 9 | 86.40 | 1 |
| Team | `openbot_license_{month,year}` | 25 for 2 users, + 15 for each extra user | 240, + 144 | 2–25 |
| Team bundle | `openbot_license_bundle_{month,year}` | 22.50, + 13.50 | 216, + 129.60 | 2–25 |

A year is 12 months less 20% (`LICENSE_YEAR_DISCOUNT_PERCENT`). The bundle discount
(`LICENSE_BUNDLE_DISCOUNT_PERCENT`: 10%) comes off after it. The amounts are
in `LICENSE_PLAN_PRICES` (EUR is the base currency; USD and PLN are `currency_options` with their own
amounts). Team prices are graduated; the 1-user prices are flat. `stripe-bootstrap.ts` creates each
price with the metadata `openbot_license_tier`, `openbot_license_interval` and
`openbot_license_bundle`, and `licensePlanFromPrice` reads them. A price with no metadata is Team monthly: the license from before
the tiers used the same lookup key. The license terms allow 3 devices for each user
(`LICENSE_DEVICES_PER_USER`); the app shows this and does not count devices.

- A checkout names `tier: "starter" | "team"` and `interval`. A request with no tier is Team monthly,
  as an app before the tiers sends. The Worker sells the bundle price when the account pays for any
  hosted server plan (`accountHasServerPlan`: active, trialing, or past due in the grace period). The
  `licenses` row stores `bundle`. After each server plan sync, `LicenseService.alignBundlePrice` moves
  an open license to the price of its tier and interval with the bundle that the account now has, with
  `proration: none`, so the change starts at the next renewal. It logs a Stripe failure and does not
  fail the sync.
- A server create can order a license (`license: {tier, users}` in `POST /v2/hosting/servers`). The
  Worker refuses a Team license on a Starter server, and more Team users than the server plan has
  members (400 `invalid_hosted_server_request`). An account with an open license gets 409
  `license_exists`. Fewer users than the people in use get 409
  `license_users_in_use`, as a license checkout does. One Checkout page then has 2 line items: the server price, and the license bundle
  price for the same interval and currency, with the users as its quantity. The customer pays one
  invoice. On the first sync of the paid subscription, `LicenseService.splitOrder` makes a license
  subscription with the metadata `openbot_order_subscription` (the server subscription), anchored at
  the server period end with `proration_behavior=none`, so its first invoice is 0. Then it deletes the
  license item from the server subscription, also with no proration. Each later sync runs the split
  again until it is done, and the metadata stops a second license subscription. The sales ledger
  divides the order invoice into a server fact and a license fact, and ignores the 0 invoice of the
  split. The Checkout session metadata keeps the order, so "Open the payment page again" makes a page
  with the same license, unless the account has a license by then.
- Promotion: the Worker setting `LICENSE_TRIAL_END` (ISO 8601, in `wrangler.jsonc`; empty turns it
  off) makes each new license free until that time. `LicenseService.trialEnd()` gives it while it is
  at least 49 hours away, because Stripe Checkout needs a `trial_end` 48 hours ahead; after that the
  license sells at full price. `GET /v1/me/license` then has `trialEnd` (ms), and the app shows
  "Free until" with the date in UTC. A license checkout sets `subscription_data[trial_end]`, so the
  license is `trialing` and the first charge is on the trial end. A server order during the promotion
  has no license item: the server is the only line, and the session and subscription metadata keep
  the order (`openbot_order_license_{tier,users,interval,trial_end}`). `splitOrder` then makes the
  license subscription at the bundle price with `trial_end` (at least 1 hour ahead, for a late
  webhook) and removes the order metadata from the server subscription. The 0 trial invoice is a
  `first_purchase` sales fact of 0, and the charge on the trial end is a `renewal`. Apps before the
  promotion ignore `trialEnd`; Stripe Checkout still shows the trial.
- The 1-user tier refuses `POST /v1/me/license/users` with 409 `license_one_user`.
  `POST /v1/me/license/plan` sells upgrades only: Starter to Team monthly or yearly, and
  Team monthly to yearly. It bills the difference now (`always_invoice`,
  `payment_behavior=error_if_incomplete`). Any other change is 409 `license_plan_change`: to go down,
  the owner cancels at the period end and buys again.
- The `licenses` table stores `tier`, `billing_interval` and `bundle` (migration `0041`). NULL is Team
  monthly.
- Users are people, not servers or computers: the owner, plus each distinct account that is an
  active member (`remote_memberships`) of a server that the owner owns. AI agents and chat-app
  participants do not count.
- While the license is open, it is a hard limit. `RemoteControlPlane` adds
  `LICENSE_SEAT_AVAILABLE_SQL` to the member seat check of an invite accept and a reactivation, in the
  same statement as the server plan limit. A full license refuses a new person with 409
  `license_users_full`. A person that the license already counts can join another server of the
  owner. Members who joined before are never removed. Without an open license, only the server plan
  limit (`getServerEntitlement`) applies.
- `apps/auth-api/src/server/license-service.ts` owns the `licenses` D1 table (migration `0038`).
  The billing webhook gives a subscription with the license lookup key to `LicenseService.sync` and
  writes nothing to `billing_subscriptions`. A Worker before the license sees an unknown plan and
  skips the event, so an old Worker keeps working.
- The desktop and web clients check the message count and the 14-day wait on the device.
  Before opening the reminder, they use `POST /v1/me/license/reminder`. The account ID in the
  request must match the session. One conditional update of `users.license_reminder_claimed`
  lets only the first client show the reminder. If the request fails, the reminder stays closed.
  If user activity delays the reminder, the client checks license coverage again after the
  pause. It keeps the original claim.
  A client with the old local `shown` flag makes the same request without opening the reminder.
  The local `claimed` flag then prevents further requests. Account deletion clears the account flag.
- The other routes are `GET /v1/me/license`, and `POST /v1/me/license/checkout`, `/users`, `/plan` and `/renewal`. The
  state is `available: false` only when the Worker has no billing, and the app then shows nothing.
  When Stripe has no active license price (it is archived to pause sales), checkout returns 503
  `license_unavailable`, and the app shows a toast with the sales address. An app on a Worker
  without these routes gets 404 and also shows nothing.
- A Stripe customer pays in one currency, so a new license uses the currency of the account's open
  subscriptions, and a server checkout in another currency gets 409 `billing_currency`. Add server
  opens in that currency and does not let the user change it. Checkout cannot buy fewer users than are in use. An increase is charged at once
  (`always_invoice`). A decrease starts at the next invoice and cannot go below the users in use or
  below 5. The subscription metadata `openbot_paid_users` and `openbot_paid_period_end` keep the
  users paid in the current period, so an increase after a decrease charges only the users above
  that number.
- Checkout keeps one open page that sells a license for each account: a license page, or a server
  order page with a license. After it makes a page, it closes the older pages of the customer that
  sell a license, so two requests at the same time return the same page. When a newer page sells a
  license, the new page closes with `license_exists`. It then reads the customer's subscriptions in
  Stripe, not only D1, so a license paid before its webhook, or a paid order before its split, stops
  the new page with `license_exists`. A second open license can still come from the
  Stripe Dashboard; `sync` logs a warning, and a person refunds it.
- Refunds are by email only; the app and the Worker have no refund action. A customer emails
  licenses@openbot.run within 24 hours of the first payment for a refund less a €3 / $3.60 /
  13.20 zł fee, once per account. There are no refunds for later changes.
- When the owner of a full license creates an invite, the members section asks to add 1 user and
  shows the extra price, then adds the user and creates the invite. A 1-user license changes to Team
  monthly for 5 users in place of the added user. At 25 users it shows "Contact
  us" and creates no invite. Admins get no step; the join tells the person that the license is full.
- Desktop calls the `license` IPC group; the web client calls the browser routes. Both render
  `@openbot/ui/features/billing/LicenseSection` in the license slot of `BillingPanel`.

## Servers on this computer

The desktop can run more servers on the same computer. Each one is a separate workspace: its own
`openbot.db`, agents, chats, workspace folders, server settings, MCP servers and browser data. App
preferences and the account sign-in stay with the desktop. The desktop creates the first server, "Local", on a new profile.

### Delete and restore the default server

On the computer that stores the workspace, use **Server settings → General → Delete server** or
the server menu. OpenBot checks the owner before deletion and recovery. It blocks deletion when
another account has a host in this workspace. Deletion and restoration restart the installed app.
In development, start the dev stack again. Wait for agents, workflows and file transfers on
this computer to finish first. Only the desktop can move these local files and restart the app.
These operations have no Team API route.

Before restart, `DefaultServer` saves `openbot-default-server-deleted-v1.json` in the desktop
profile. The record identifies the owner, the files and the recovery period. After shutdown,
the next start moves the database, server records, messaging credentials, provider history
and managed agent folders to private recovery folders on the same volumes. It skips symbolic
links, replacement files and external workspaces.
Shared files, downloads, other servers, account sign-in and app settings stay in place.
The desktop requests removal from the account when the owner signs in. It excludes the host
from directory sync while removal is pending.

The desktop uses a separate store in `desktop-client` and cannot publish the deleted server.
It keeps the selected joined server or selects the first remaining server. With no servers,
the user can restore the default server, create a server, join one or open account settings.
New local servers run as separate processes.

For 30 days, the owner can select **Your settings → General → Restore server** on this computer.
OpenBot checks all destination paths before it moves the files back. If a move stops partway,
select Restore server again to continue. OpenBot registers the restored host for its owner.
Account changes such as removal of memberships and invitations can require new invitations.

The owner can select **Move to Trash** to end recovery early. Otherwise, the first start after
30 days checks the restore paths before it moves the files to the system Trash. A file conflict
prevents automatic cleanup. A restore request stops automatic cleanup even if a replacement
file blocks the first move. The owner can retry the restore or select Move to Trash.
A failed move to the Trash resumes at the next start.
The deletion record prevents automatic creation of another default server.

### Mobile Connect

Mobile Connect can use the selected server if the account owns it and the desktop has its
trusted fingerprint. A server on this computer must complete account registration first.
Otherwise, the desktop uses its default server if it still exists. With no eligible server,
the phone can still sign in through the account. The account service checks ownership and
the fingerprint before it issues a code or link. The desktop stores links by server in the
protected session. The account service identifies the host of each permanent link in the phone
list. The desktop uses that host to count phones and show new connections for the selected link.
Cancellation uses the server that issued the ticket.

### Additional servers

Each extra server is a headless child process of the same binary (`src/main/local-server-child.ts`).
`LocalServers` (`src/main/local-servers/local-servers.ts`) starts it with its own `--user-data-dir`
(`<userData>/local-servers/<id>`) and its own agent root (`~/OpenBot/Servers/<id>`). The child
sets up a password host whose one member is the owner, starts the Team API on loopback only, and
writes one ready line to stdout with the API address and its identity. The line has no secret. The
desktop pins the identity at the first start, signs in as the owner with the password, and attaches
the server as a joined server with `thisComputer: true`. `kind` stays `"remote"`.

- **Registry.** `openbot-local-servers-v1.json` in the desktop userData. The owner password is 32
  random bytes, sealed with the secret storage cipher. A file that this build cannot read is
  read-only: no server starts and no write replaces it. Folder names come from a UUID, so a
  changed file cannot name another path.
- **Connection entry.** The server is an HTTPS entry in `openbot-remote-servers-v1.json`. The
  directory sync keeps it. While the child is stopped, the entry has the address
  `http://127.0.0.1:0` and no token, so a client never reaches an old port.
- **Lifetime.** The child ends when its control pipe closes: stdin, or fd 3 on Windows, where
  Electron replaces `process.stdin` with a stream that only ends (#4868). Teardown step 57 stops
  all children before the joined-server connections close (step 60). The sibling scan before an
  update leaves out the child PIDs. The desktop installs the update for its children too, so a
  restart when idle and the automatic install also wait while an agent of a child works (the
  child's `OPENBOT_LOCAL_SERVER_WORKING` line, reason `agent-turn`). After an unexpected exit, the desktop starts the child again
  after 5 seconds, at most 3 times in 10 minutes. The owner password is registered for redaction
  and is never logged.
- **Provider sign-ins.** A server made since #15846 has the folder `provider-homes` in its user
  data. At each start, `LocalServers` gives the child its own `CLAUDE_CONFIG_DIR`, `CODEX_HOME` and
  `GROK_HOME` there, so its default provider account is its own: a sign-in or a sign-out on one
  server does not change the others. Gemini stays shared: Antigravity before 1.5.3 ignores
  `GEMINI_HOME`, and the desktop does not know the CLI version of the child. Other providers also
  stay shared. Claude Code reads its user setup from `CLAUDE_CONFIG_DIR` too, so on such a server
  "Use my Claude Code setup" loads the `CLAUDE.md`, skills and agents of `provider-homes/claude`.
  The child also gets `OPENBOT_CLAUDE_USER_CONFIG_DIR`, the Claude folder of the desktop
  (`~/.claude` or its own `CLAUDE_CONFIG_DIR`), and each Claude session there gets the hooks and the
  enabled user plugins of that folder, as an added Claude account does: the hooks in the flag settings
  file, the plugins as plugin folders (`readClaudeHomeSetup` in `claude-client.ts`). The sign-in
  values of that folder stay out. Claude Code also uses a separate macOS Keychain
  item when `CLAUDE_CONFIG_DIR` is set. A server without the folder, made by an earlier build, keeps
  the shared homes (`~/.claude`, `~/.codex` and `~/.grok`): a new home would remove its sign-in and the
  Claude session files that its agents resume from. An earlier build ignores the folder.
- **Delete.** The desktop stops the child, removes the entry, and moves both folders to the trash
  with `shell.trashItem`. It never deletes them.
- **Rename.** The `host-admin` identity route, as on any joined server that the user owns. The child has
  no account session, so it skips the account owner check and the account steps (`passwordOwner`) (#5092).
- **Account.** While the desktop app is signed in, `LocalServers` registers each running server for
  the account (`centralAuth.registerRemoteHost`), with the child's key, its name, and its owner member
  as the owner membership. The ready line carries that member id. The desktop app keeps the machine
  token with its session and writes it to the child's control pipe, one JSON line
  (`local-server-child.ts`). The child keeps it in memory only (`CentralAuthManager.useHostCredential`)
  and calls `HostService.publishLocalServer`: it gets Signal tickets, meets devices, and sends push
  notifications and Live Activity updates with that token, as a published host does. Its Team API
  stays on loopback for the desktop app. A device ticket names the child's owner member, so the
  owner's phone acts as the owner. A sign-out or another account sends `unpublish`. The sign-in
  state `loading`, and the state `error` with the issue `auth_api_unavailable`, do not: the child
  keeps its token until the state settles (#19762). A sign-in, and each start, registers again. A
  start on this computer does not wait for the account service. A failed registration is tried
  again after 1 s, doubled each time up to 60 s with ±20 % jitter, or after the `Retry-After` of a
  429 (at most 1 hour, as for the account session retry). A 4xx answer other than 408 and 429 stops
  the retries. A retry that wakes after the child process ended, after the server was published,
  or while no account is signed in does nothing. The wait does not hold the account step lock.
  `bun scripts/local-server-publish-retry-e2e.ts` checks it with a real child process.
- **Members and invitations.** The child has no account session, so the desktop app sends the member
  and invitation calls of a registered server to the account service with its own session
  (`RemoteTeamDirectory`, `isRegisteredThisComputer`), as for a WebRTC server. Before the
  registration, they go to the child's Team API, which lists its owner. Invited people join over WebRTC.
  The child reads its members through the desktop app: it writes the line
  `OPENBOT_LOCAL_SERVER_REQUEST members` to stdout, and the desktop app answers on the control pipe
  with `members` (the account directory) or `members-unavailable` (not registered, or the read
  failed). After the desktop app changes or removes a member, it writes `members` without a request,
  and the child syncs it and closes the sessions that the directory no longer allows. The sync keeps
  the child's owner row (`passwordOwner`), because the desktop app logs in with its username.
- **Directory.** The account then lists the server. `reconcileWebRtcHosts` leaves out every server
  that `setThisComputerServers` names, so the desktop app keeps its loopback entry. Other computers
  and phones of the account list it as a WebRTC server.
- **Delete from the account.** A delete records the server id in `removedHostIds` of the registry and
  removes the host from the account (`removeOwnedRemoteHost`) when signed in. A 403 or 404 counts as
  removed; a 401 does not. The id stays until then, so a sign-in retries it, and the directory sync does not
  list it meanwhile. An earlier build ignores the field.
- **From a phone.** `local-servers-v1` on the desktop app's own server lists the servers and creates
  one. The create does not change the server that the desktop app shows. It answers after the child
  started and was registered, so the phone reads its server list again and finds the new server.
  A delete from the phone runs the desktop delete and answers after the account removal. The phone
  shows Delete server for such a server, through its computer's server, which must be online. It shows
  no Remove server for the desktop app's own server. Only the desktop can delete that server.
  The phone knows both kinds after the computer's server was online in that session.

Limits:

- A user can create at most `LOCAL_SERVER_LIMIT` (5) servers on this computer, in addition to
  "Local" if it still exists. Each one is a full OpenBot process that runs all the time. `LocalServers.create`
  refuses one more with `error.remote.localServerLimit`. The create dialog tells the user before
  they type a name.
- A child server is reached as a joined server. Features behind `kind === "local"`, such as
  Computer Use, voice and the local browser dock, work only as far as the Team API carries them.
- While the desktop app is signed out or closed, only this computer can connect: members reach the
  server only while the desktop app runs and is signed in.
- The child has no account session, so an owner that ends a device's session from the child's Server
  settings does not end it on the account service. The account has the name of the child's last start,
  and no logo of the child.
- The provider CLI sign-ins in the home folder (`~/.codex`, `~/.claude`) and `~/.agents/skills` are
  shared with the other servers.
- Not confirmed: the memory of each child, the agent browser in a child with no window, and which
  process gets an `openbot://` link on macOS.

## macOS Host Manager

`scripts/macos-tenant-setup.swift` is a separate administrator command for new Standard accounts.
It uses OpenDirectory directly, creates only new empty homes, and stores generated credentials
in a new root-only file before account creation. It is not installed or called by the daemon.
The Host PKG installs this as `create-tenants`, alongside the standalone `openbot-host` CLI.
`openbot-host-service.ts` owns setup/verification sequencing; `openbot-host-macos.ts` owns OS
operations. Passwords cross only the native helper's captured pipe and the administrator's tty,
not the host protocol. The root-only recovery file is removed after successful presentation.
`build-host-installer.ts` and `verify-host-installer.ts` own release packaging and the exact
payload manifest. Package installation preserves host registration and state; only the application
is automatically updated. A Host Manager upgrade requires an administrator-installed signed PKG.

The optional standalone root helper (`scripts/host-manager.ts`) uses the lifecycle in
`src/main/host-manager.ts` and fixed macOS operations in `scripts/host-manager-macos.ts`.
`src/main/host-update-coordinator.ts` is the unprivileged tenant client, not an update leader.
The local protocol types live in `packages/contracts/src/host-manager.ts`; bounded file parsing
and owner checks live in `src/main/host-update-files.ts`. Only the helper publishes host control
state or replaces the shared application. It has no dependency on tenant storage services.
The tenant process owns an in-memory activity generation in `src/backend/restart-activity.ts`.
Backend work and main-process sessions advance it, so work between status polls resets the idle
grace. This counter contains no user data and is never sent to the host. Health and restart
readiness remain false until agent initialization succeeds.
See [multi-tenant hosting](../multi-tenant-hosting.md) for installation, permissions, and acceptance.

## Hosted servers

A hosted server is one [boat](https://boat.dev) sandbox for one account. It runs the Linux
OpenBot build under Xvfb and is a normal Remote host after its first start. The account Worker
owns the sandbox lifecycle: it creates, resumes and deletes sandboxes, and D1 keeps the desired
and observed state. A server reports each minute while it is in use, and the Worker stops it after
15 minutes with no report. boat also stops each sandbox at the end of a 2-hour lease that activity
extends. When boat stops a server in use, the Worker resumes it, and clients ask the Worker to
start a stopped server when a connection fails. No message
waits in the Worker while a server is stopped; the client keeps it and connects again. The Worker's boat key cannot read files or run commands in a
sandbox. On a hosted server only, main reads the memory of the machine, and the backend holds new
turns while it is low and limits the turns that run at the same time. See
[hosted servers](../hosted-servers.md) for the flow, the configuration, the memory guards and the template.

A self-hosted server uses the same Linux build, scripts and units on the owner's own computer, with
`/opt/OpenBot/hosted/mode` set to `self`. It has no claim: main starts in server mode
(`src/main/server-mode.ts`, `OPENBOT_SERVER=1`), and the `openbot` terminal command signs it in over
a Unix socket in the 0700 runtime directory of the service user. Main publishes the host after each
sign-in. See [self-hosted servers](../self-hosted-server.md).

### Remote release checks

`host-release-v1` adds release status and check routes for all signed-in server members. It does not change
`host-update-v1`, which still refuses installation requests and checks when updates are managed
or disabled. The new check reads only the official stable release manifest for the host platform
and architecture. It never installs files, restarts the host, or changes update preferences.
The host checks that the manifest contains a compatible asset and returns only version, phase,
and installation method. Feed errors return a safe status and can be retried.
The method is `self-update` when the host's updater can install, also in a container of
`docker/instances`, whose host pulls the image on request
([Updates from the app](../docker.md#updates-from-the-app)). Other containers report `container`.

`HostReleaseService` owns release discovery. `RequestedUpdate` still owns idle restarts and
`UpdateService` still owns app updates. Desktop and web use the new capability when available;
older hosts keep their existing update controls. The status poll is passive and does not keep a
hosted server awake. Mobile shares the protocol codecs but has no new update screen.

`host-member-update-v1` adds `/v1/host/update/status`, `/check`, and `/start` for all active,
signed-in server members. It reuses the released update snapshot. The start body is empty:
requests always wait for idle time and preserve any existing schedule. Host restrictions still
apply. Cancellation, preferences, and forced restarts stay on the administrator-only
`host-update-v1` routes. Desktop and web clients show member controls only after this capability
is negotiated; older hosts keep the administrator-only panel.

## Remote connect measurement

`bun run perf:remote` (`scripts/remote-sync-perf-e2e.ts`) is the baseline for lazy sync. It reports
the time until the workspace can be used, and the host requests that block that point.

- `packages/team-client/src/sync-profile.ts` records each request of `RemotePeer` (web, mobile), of
  `TeamWebRtcClientTransport` and of the HTTPS arm `requestJson` (desktop main): route template,
  method, transport, times, bytes and the requests in flight. The dev test client uses the HTTPS arm
  when its account has no WebRTC membership of the host, so the report names the transport. It records only when a sink is installed. The web harness installs
  `globalThis.__openbotSyncProfile` before the page loads. Desktop main installs a file sink only in an
  unpackaged build with `OPENBOT_DEV_SYNC_PROFILE=1`; it writes `dev-sync-profile.ndjson` in the profile
  root, which no export reads. A route keeps its words and `v<n>` segments; every other segment becomes
  `:id`, and query values are dropped. Records never go to the trace file, the logs or analytics.
- Marks use fixed names only, `openbot:remote-<step>`. Web: `session`, `workspace-code`,
  `hosts-start`, `hosts`, `connect-start`, `peer:<step>`, `connected`, `workspace-ready`,
  `panels-ready` and `conversation-ready`. Desktop renderer:
  `workspace-load`, `workspace-shell`, `workspace-ready` and `conversation-ready`. Desktop main keeps
  its `remote-connect:*` spans in `logs/trace.ndjson`; the harness aligns them by their `at` time.
- A request that ends before `workspace-ready` is a gate request. The report gives their count, bytes,
  critical-path depth (the longest chain of requests that do not overlap) and repeated routes, and the
  count and bytes of the background requests until the client is idle for 500 ms. A repeat is the same
  method and route template, so one read for each agent also counts; the route table separates them.
- The `desktop` client has one cold sample, the process that is running, and with
  `--allow-mutations` it reloads the renderer for the next runs. Main keeps its connection during a
  reload, so those runs measure the renderer gate only. The cold sample starts with the host when
  `dev:test-client` starts both, so it includes the host start.
- The `desktop-start` client (`--allow-mutations`) restarts only the test client with
  `bun run dev:restart-client`, while the host stays live. The supervisor stops its own test-client
  child by PID on `SIGUSR2` and starts it again. The run measures from the main process start, which
  is the first line of `dev-sync-profile.ndjson`. It writes `steps.md`, the time of each step from
  that origin.
- `OPENBOT_DEV_CLIENT_TRANSPORT=webrtc` makes the test client sign in as the dev host user. The
  account directory then lists the host, and the client connects over `webrtc-v2` as real users do.
  Without it, the client joins over the HTTPS arm. A new `dev:seed` gives the host a new id while the account keeps the old one; pass
  `--host-id=<id>` so the web client opens the new host.
- `web` runs start with no saved workspace frame and `web-warm` runs start with the frame of the
  first load; `frameMs` is the time to the `workspace-frame` mark. The first warm web run and the
  first desktop reload write `web-warm-frame.png` and `desktop-frame.png`. A desktop reload keeps
  the connection of main, so the host often answers before the screenshot ends; the log says which. `--latency=<ms>` delays
  each document and fetch request of the web page by that time, and each WebSocket message by half
  of it. Module files keep their time, because the dev server sends hundreds of them. The page wrapper
  also delays each `RTCDataChannel` send and message by half of it. For the desktop client, start
  the stack with `OPENBOT_DEV_RTT_MS=<ms>`: an unpackaged main then delays the account service calls
  by the full time and each data-channel send and message by half of it. The desktop Signal socket is
  in the hidden peer window, so it keeps its time. The report warns when this value is not equal to
  `--latency`. `OPENBOT_DEV_DOWNLINK_KBPS=<kbit/s>` also limits the data that an unpackaged desktop
  client receives on the data channel to that rate. `scripts/workflow-canvas-pictures-perf-e2e.ts`
  uses both values to measure the pictures of the Workflows canvas on a joined server.
- A failed request records a safe code (`http/<status>/<code>`, `errno/<code>` or `error/<tag>`), and
  an interrupted one is `aborted`. The report counts them by route. It never records a message, a URL
  or a host.

## Remote connect order

A client connects to a live host with as few serial round trips as it can.

- Desktop main does not wait for the Dynamic Island before it loads the main window. Startup reads
  only the Island preference, and the Island pages load at the same time as the main window.
- After the WebRTC peer is `connected`, desktop main reads `/v1/compatibility` once
  (`refreshWebRtcCompatibility` forces the read). It does not read it twice in sequence.
- Desktop main keeps the negotiated protocol of each host in memory, for WebRTC
  (`TeamWebRtcClientTransport`) and for Direct HTTP and LAN (`RemoteServerClient`). With a kept
  protocol of v10 or later, a reconnect sends the capability lists on the first compatibility read,
  so it makes one read, not two. When the host answers without the `absent` list, the client reads
  again with the lists. A WebRTC answer of 400 or 426 to the guessed read drops the kept protocol and
  reads again. The end of a WebRTC session and `clear()` drop the kept protocols. The first connection
  after a start has no kept protocol and still makes two reads.
- The hidden WebRTC bridge window starts at app start when a joined `webrtc-v2` server is stored
  (`warmBridge`). With no joined WebRTC server, nothing starts. The app teardown stops the bridge on
  quit, as before.
- The bridge keeps the ICE servers of the last Signal `ready` for each host, with their time. While
  they are less than half of `SIGNAL_TURN_CREDENTIAL_TTL_SECONDS` old, desktop main sends
  `prepare-signal` at the same time as the session and ticket steps. The bridge then makes the peer
  connection, the 4 data channels and the offer, and gathers ICE candidates before the ticket comes.
  `connect` adopts the prepared peer when the Signal URL and the ICE policy are the same, and sends
  its offer at `ready`. Without fresh ICE servers, or after 30 s with no `connect`, the bridge
  discards the prepared peer and makes a new one at `ready`.
- When the host has `agents.v1` sync open, a connect does not read `GET /v1/agents`. It waits up to
  15 s for the first synced agent list, publishes that list as the roster, and marks the `sync`
  connect phase. A host without sync, or a sync that does not settle, uses the HTTP read as before.
- A wake from sleep probes each WebRTC host with a 3 s compatibility read
  (`REMOTE_WAKE_PROBE_TIMEOUT_MS`), not 15 s. With no answer, the client closes the path and
  connects again at once. The event reconnect backoff starts at 0.5 s with 20% jitter.
  `scripts/sync-handshake-latency-e2e.ts` measures the compatibility reads, the agent list reads,
  the wake recovery and the reconnect time with a simulated 60 ms round trip.
- The web app loads the workspace code at the same time as the session request.
- The web client stores the negotiated host protocol in `localStorage`
  (`openbot.web.host-protocol:<account>:<host>`). It holds the protocol number only. When it has one,
  the gate reads start with that protocol at the same time as the compatibility read. When the new
  compatibility gives a different protocol, the client drops the early results and reads again. A
  first connection, with no stored protocol, reads compatibility first: without it the request frames
  name the bootstrap capabilities only, and the host answers less or fails.
- A web server switch does not wait for the old host's session end (`POST .../sessions/<id>/end`).
  Each switch gives the opened host a new peer, and the old peer ends its sessions in the
  background. The old host's tab lock stays held until the end returns: the account service gives
  a new connection to that host the same session while it is active, and a late end would close it.
- When this tab has an online status connection to the target host, that connection becomes the
  opened host (`WebHostConnections.handOver`). It keeps its session, Signal socket, WebRTC path and
  tab lock, and takes the opened host's actions and `waitForHost`. The switch then sends no session,
  ticket, Signal or ICE step. Status connections use the same stored host protocols as the opened
  host, so a handed-over peer sends the right capabilities.

## Remote workspace frame

A client that comes back to a joined server shows the workspace of its last load at once, read-only,
and replaces it when the host answers (`src/renderer/src/features/servers/remote-workspace-frame.ts`).

- The frame holds the agent summaries, the model options, the sidebar layout, the hidden agents, the
  channel rows and, on the web, the agent that was open and the ids of the 4 agents opened last. It
  holds no message text: the `preview` of
  each agent is removed before the write, and a channel keeps its name, title, members and lead
  agent, with no last message, instructions or counts. It does not hold capabilities, status,
  queues or conversations. The channel rows stop the agents below them from moving down when the
  channel list comes.
- It is in the renderer's `localStorage`, one key for each account and server
  (`openbot:remote-frame:v1:<account>:<server>`), not in `openbot.db`. The host stays the source of
  truth. A frame older than 30 days is not shown, and a frame with no agents is not shown.
- Desktop applies the frame only when setup is complete and the remote server has no content yet:
  `hasContent` turns on while `loaded` stays off, so the shell shows the cached-content notice. The
  frame agents do not become the active agent, and the reads of all queues wait for the first roster
  from the host, so no host request starts before the connection.
- Web applies the frame in `connectWorkspace` when it does not keep a loaded workspace of the same
  host. It does not seed capabilities, so the capability-gated reads wait for the connection, and
  an agent avatar with no saved copy loads only when the host is online. The web connect starts
  before the frame renders.
- The frame names each picture by a host URL, which only the host can answer. Each client thus keeps
  a copy of the pictures that it loaded, and shows the agent pictures while the host is offline. The
  frame keeps no channel picture URL, so a channel copy only saves a download while the host is online. Desktop keeps agent
  and channel pictures on disk in the main process (`src/main/remote-picture-cache.ts`, folder
  `remote-pictures` in `userData`, one account, 400 pictures for each server). Web keeps agent
  pictures in the browser's Cache storage
  (`src/renderer/src/features/web-client/web-agent-pictures.ts`). A picture URL names a version, so
  a new picture is a miss and replaces the copy. Sign-out, a change of account, server removal and
  the end of access (`authentication_required`, a revoked session) delete the copies; a download
  that started before the delete stores nothing.
- A frame agent's row shows no preview: the last message is not known, so it does not say that
  there are no messages. Until the host lists channels, the sidebar sets `channelPreviewsPending`,
  and a channel row with no last message shows no preview and no time.
- The frame costs one render of the sidebar before the host answers. On a local host with 50 agents
  in a dev build, the web workspace is ready about 230 ms later than with no frame, and the frame
  shows about 140 ms before a cold start is ready. With 300 ms added latency the frame shows about
  1.4 s before a cold start is ready.
- Both clients write the frame after the workspace read and after the panels read, and again when
  the user hides, restores or moves an agent, and when the channel rows change. The web also writes
  the open agent when it changes. An agent that the user opens during the frame stays open after
  the load. After the open agent loads, the web reads the latest page of up to 3 of the agents opened
  last, one at a time, so that the first switch to one shows its messages at once. It does not read
  an agent that already has a kept page.
- While the frame shows, the composer says that the client connects, and the setup prompts wait
  for the host's status, so a frame does not show "Complete provider setup".
- The host answers `GET /v1/agents` when its agents are loaded (`AgentInitializationGate.awaitRoster`).
  It does not wait for the later start steps (automation sync and the routine sweeps), which do not
  change the roster. The frame of a server is deleted when the host ends access
  (revoke), and when the server leaves the account's server list. All frames are deleted on
  sign-out.
