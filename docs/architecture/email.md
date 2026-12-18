# Email

The Email page is a generic IMAP and SMTP client. It works with each standard mail server: Private
Email, Gmail, iCloud, Yahoo and Fastmail with an app password, Zoho, GMX, Proton Mail Bridge and the
mail server of a company domain. The mail stays on the mail server. OpenBot keeps only the account
settings, the tags and the sender rules.

## Parts

| Part | Files |
| --- | --- |
| Contract | [`ipc-email.ts`](../../packages/contracts/src/ipc-email.ts), Team API [`email-v1.ts`](../../packages/contracts/src/team-protocol/email-v1.ts) |
| Service | [`src/main/email/`](../../src/main/email/): `createEmailService` in `email-service.ts` |
| IPC | [`email-inputs.ts`](../../src/main/ipc/email-inputs.ts), [`email-handlers.ts`](../../src/main/ipc/email-handlers.ts), [`email-decoding.ts`](../../src/preload/email-decoding.ts) |
| Host route | [`route-email.ts`](../../src/main/team-api/route-email.ts) |
| Shared UI | [`packages/ui/src/features/email/`](../../packages/ui/src/features/email/) |
| Renderer | [`src/renderer/src/features/email/`](../../src/renderer/src/features/email/), web client [`web-email.ts`](../../src/renderer/src/features/web-client/web-email.ts) |

`EmailHost` in `email-port.ts` is the one interface of the page. The desktop calls
`window.openbot.email.*` with the server ID. The web client posts to `EMAIL_ROUTES`.

## Email switch

Email is on by default. An owner or admin turns it off or on in Server Settings > General > Email
(`ServerEmailSetting`). `email-preferences.json` keeps `enabled`; a file without it, or no file, means
on, and a saved `false` (from the earlier Experimental switch) stays off. The switch is per server: `EmailSettings { enabled }` through
`email.settings` and `email.setSettings`, and on a joined server through `EMAIL_ROUTES.settings`
(every member) and `EMAIL_ROUTES.setSettings` (owner or admin). While it is off, the page rail does
not show Email, an open Email page closes, and the host stops the inbox watcher and closes its IMAP
and SMTP connections. The accounts, the tags and the rules stay. The service refuses every other
operation with `missing` while the switch is off, so that no request fills the sync caches or
writes `email-cache.bin` or `email-threads.bin` again. A change sends `email-changed`, so each client reads the switch
again.

## Data

A server has up to `EMAIL_LIMITS.accounts` (10) mailboxes. Each mailbox is one account in
`email-accounts.json`. An add beyond the limit fails with `limit`; a duplicate address fails with
`duplicate`. The Email page shows one mailbox at a time, and the account menu at the bottom of the
sidebar selects it. With two or more mailboxes, the menu also has All Inboxes at the top. It shows
the mail of every mailbox in one list, newest first, with the mailbox name on each row, and the
folders of each mailbox in the sidebar. The client merges the lists of each mailbox; the host routes
do not change. A reply and a move use the mailbox of the message, and New email sends from the
default mailbox. The selection only changes the client view: every account keeps syncing in the
background.

The server has one default mailbox, stored as `defaultAccountId` in `email-preferences.json`. An
admin chooses it in the account menu of the Email page or in General > Email. When the
preference is empty or points to a removed account, the first account is the default. The Email
page opens on it, and shows it again when the selected account is removed. A client reads it from
`EmailOverview.defaultAccountId`.

The host advertises `email-multi-account-v1`, and a client gates Add account and the default mailbox
controls on it. A client that does not declare `email-multi-account-v1` in its request capabilities
is a release from before this change: its decoders accept only one account. The host shows it only
the default mailbox (`src/main/team-api/email-single-mailbox.ts`): the overview, the signature
defaults of the templates route and the `email-sync-changed` event keep only that account. The list
and thread routes already take one `accountId`, so they need no change.

- `email-accounts.json` in the user data folder: a versioned file with the accounts. The password is
  encrypted with the operating system's secret storage and registered for redaction when it is read
  or saved. An update that changes the IMAP or SMTP server must give the password again, so that
  the saved password never goes to a new server. A damaged file makes the store read-only, so that a save cannot overwrite it.
- Each account has a `name` (empty when it is added). Sent mail uses it as the display name of the
  From address. An owner or an admin changes it with "Rename mailbox" in the mailbox menu, through
  `updateAccount`, so a joined server uses the same Team API route.
- Each account has `aliases`: up to 50 more addresses that it can send from, as Private Email,
  Fastmail and other providers allow. An entry without `aliases` reads as no aliases. The list does
  not contain the primary address, and each address is there once (case is ignored). OpenBot does
  not verify an alias with the provider: the SMTP server can refuse a From address that it does not
  allow, and the send then fails with the server error.
- `aliasesFound` records that OpenBot looked for the aliases of the account; an entry without it
  reads as false. It stays in the store and is not in the `EmailAccount` contract. While it is false
  and Email is on, `email-aliases.ts` runs once in the background, after the account is added or
  when the service starts. It reads the newest 200 messages of the Sent folder (the From address)
  and of INBOX (`X-Original-To` and `Delivered-To`). An inbox address counts only when it is on the
  account's own domain, that domain is not a shared provider domain such as `gmail.com`, and it got
  2 or more of those messages. The found addresses, most frequent first, go after the aliases that
  are already there, up to 50. When 5 or more different addresses on that domain (not the primary
  address) got inbox mail, the run also sets `catchAll`. Then the flag is true, so an alias that
  the user removes, or a catch-all that the user turns off, does not come back. A failed run keeps
  the flag false, and the next start tries again.
- `catchAll` (an entry without it reads as false) lets the account send from each address on the
  domain of its primary address. The user changes it in the Aliases dialog.
- `email-preferences.json`: the switch `enabled` (off when the file or the field is missing), tags (`id`, `name`, `hue`), sender rules (`accountId`, `address`,
  `folderPath`), domain rules (`domainRules`: `accountId`, `domain` in lower case, `folderPath`; a file
  without the field reads as no domain rules) and folder icons (`accountId`, `path`, `icon`: one emoji). A folder rename or delete
  moves or removes its icon and the icons of its subfolders, and the sender and domain rules that
  point to them. A file without `icons` reads as no
  icons. The IMAP server does not keep the icon.
- A tag on a message is an IMAP keyword equal to the tag ID: `$ob-<name slug>-<6 random hex>`. The
  random part makes sure that a new tag never gets the keyword of a deleted tag. A server whose
  `PERMANENTFLAGS` does not have `\*` cannot keep tags, and a tag change fails with `keywords`.
- A tag view searches the server with `KEYWORD <tag ID>` (`EmailListInput.tagId`). It searches All
  Mail when the account has it (Gmail), else the inbox, the archive and the user folders. A tag ID
  that is not in the preferences gives an empty list. Gmail support for custom keywords is not
  verified.
- Starred and Unread search the server with `FLAGGED` and `UNSEEN` (`EmailListInput.flag`), so mail
  older than the first page shows too. Starred searches the Gmail Starred folder when the account has
  it, else the same folders as a tag view. Unread searches only the inbox. An opened message stays in
  Unread until the user leaves the view.
- "Mark all as read" (`folder-read`) sets `\Seen` on all messages of one folder (`STORE 1:* +FLAGS`).
  On Inbox and Unread it does this for the inbox of each shown account. The side panel offers it on a
  right click of Inbox, Unread and each folder, and in the folder's more menu. It is not on Starred,
  Sent, Archive or a tag: those views can span many folders, or All Mail on Gmail.

No SQLite table and no migration.

## Settings detection

`detect` tries these sources in order and stops at the first result:

1. Built-in presets by domain (`email-detect.ts`).
2. The domain's autoconfig file: `https://autoconfig.<domain>/mail/config-v1.1.xml` and
   `https://<domain>/.well-known/autoconfig/mail/config-v1.1.xml`.
3. Mozilla ISPDB: `https://autoconfig.thunderbird.net/v1.1/<domain>`, with the domain only.
4. MX records mapped to known providers. Google Workspace on a custom domain gets the Gmail settings.
   Only the records with the lowest priority count; among them the first known provider wins, so a
   forwarding host at the same priority does not hide it.
5. SRV records (RFC 6186 and RFC 8314).
6. No result: the connect form opens the server fields.

Each request uses HTTPS only, a 5 s deadline and a size limit. The parser takes only `imap` and
`smtp` servers with SSL or STARTTLS.

`auth` tells the form what to show: `password`, `app-password` (a link to `helpUrl`) or `oauth-only`
(Outlook.com and Microsoft 365, which refuse basic sign-in; the form stops there).

## Connections

- TLS is always on. `tls` is implicit TLS. `starttls` requires STARTTLS. Certificates are checked,
  except on a loopback host (Proton Mail Bridge).
- One IMAP client for each account is used again for operations. Each folder operation holds the
  mailbox lock. Reads use `BODY.PEEK`, so a read does not set `\Seen`; the page sets it when a thread
  opens. An operation on one folder takes a free pooled client that already has that folder selected,
  when there is one, so it does not send `SELECT` again.
- SMTP uses a pool of one connection for each account. It closes after 60 s without a send, and it
  never sends a message again after a failure. A send returns when the server accepts the message.
  The Sent copy and `\Answered` on the replied message run after that, and then `email-changed` goes
  out.
- `EmailSendInput.from` sets the From header and the envelope sender. It must be the primary address
  or an alias of the account, or, with `catchAll`, an address on the primary domain
  (`canSendFromEmailAddress`); else the send fails with `missing`. The display name is the account
  name. A message from the primary address or an alias is outgoing, and thread grouping treats
  these addresses as the user (`ownsEmailAddress`). A catch-all address counts as the user only in
  the Sent folder, because other people on the domain can have their own mailboxes. A change of the
  aliases or of `catchAll` clears the read-message cache of the account.
- The Rules row under New email opens the Rules dialog (`packages/ui/src/features/email/EmailRules.tsx`).
  It adds a rule for an address or a `@domain`, lists all sender and domain rules with a search,
  changes the folder of a rule and removes a rule. A rule points to a folder of the user; the inbox
  is not a choice.
- New email lists the primary address and the aliases in its From menu. A reply shows a From menu
  only when the account has aliases or `catchAll`. With `catchAll`, the menu has "Other address", a
  field for the part before `@`. A reply starts on the primary address or an alias that got the
  newest message of the thread (To or Cc), else the address of the newest sent message; then, with
  `catchAll`, the same search for an address on the domain; else the primary address.
- To, Cc and Bcc use `RecipientField` (`packages/ui/src/features/email/EmailRecipientField.tsx`). Each
  address is a chip with a remove button; a select on the address moves it back into the text for
  an edit. A comma, a semicolon, a new line, Enter, Tab, a space after a full address and a blur
  make chips (`typedRecipients`, `recipientsIn` in `email-model.ts`). A paste accepts
  `Name <address>`, quoted names with commas and `mailto:`. An address that is in the field already
  (case is ignored) is not added again. An incorrect address stays as a red chip, and Send stays off
  until it is removed or corrected. The send and draft contracts do not change: they still get a
  list of addresses.
- A watcher keeps one more connection in IDLE on the inbox (NOOP every 2 minutes when the server has
  no IDLE). After an event it waits 1 s, so that a burst of events makes one load. New mail applies
  the rules: a sender rule for the exact address wins; else the domain rule with the longest domain
  that is the sender's domain or a parent of it (`@example.com` also matches `@mail.example.com`). The first pass of a connection without rules takes the newest UID from the
  `SELECT` and does not search; after that, new mail searches only the UIDs after the last seen UID. New mail, an expunge and
  a flag change load the cached inbox pages again and send `email-changed` when they changed. After
  a failure it waits 30 s, and doubles the wait up to 5 minutes.
- A list without search fetches the UIDs and flags of the newest 50 messages by sequence number, not
  `SEARCH ALL`. A search or a filter still uses `SEARCH`. When the pooled connection already has the
  folder open, a `NOOP` comes first, so the message count includes the changes of other connections.
- Throttle: `ETHROTTLE`, the response codes `THROTTLED` and `UNAVAILABLE`, and server text
  such as "too many connections" or "rate limit" start a cooldown of the account (`email-throttle.ts`).
  The cooldown is 1 minute, or the wait that the server gives, and it doubles at each new throttle up
  to 15 minutes. A success after the cooldown resets it. During a cooldown the pool opens no new
  connection, the sync skips the account and the pages left in a running sync, and the watcher
  waits until the cooldown ends. A throttle maps to `server`, so the account does not show a sign-in
  error. The text match does not apply to a failure with the response code `AUTHENTICATIONFAILED`:
  wrong credentials stay a sign-in error.
- Errors map to `EmailErrorCode`. The message is a catalog key. Server text never reaches the user
  or the log.
- A send (`SmtpPool.send`, `sendFailure` in `email-errors.ts`) maps an SMTP reply to the step that
  failed: a 5xx at `MAIL FROM` is `sender-refused`, at `RCPT TO` `recipient-refused`, and at `DATA` or
  after the message data `message-refused`. A 5xx with an enhanced status code (RFC 3463) for the
  mail system, the network or the content (`5.3.x`, `5.4.x`, `5.6.x`, such as a daily sending limit)
  is `message-refused` at every step, because the address is not the cause. A 4xx at these steps is
  `busy`. Sign-in refusals stay sign-in errors. When the connection ends or times out after the
  message data went out with no
  reply, the result is `maybe-sent`: the server can already have delivered it, so the text tells the
  user to ask a recipient before a second send. OpenBot reads the "message data sent" point from the
  nodemailer logger entry with `tnx: "message"`, linked to the send by its Message-ID. A loss before
  that point keeps `network` or `timeout`. A send timeout closes the pool with `force`, so a
  connection that still uploads the message stops and the server does not deliver it.

## Caches

Only the folder lists, the first pages (see Sync) and the thread results are written to disk. All
other caches are in memory only.

| Cache | Where | Key | Size | Notes |
| --- | --- | --- | --- | --- |
| Folder lists | Main (`email-sync.ts`) | account | all accounts | Each folder has a version from `STATUS`: `UIDVALIDITY`, messages, unseen, `UIDNEXT` and `HIGHESTMODSEQ`. |
| First pages | Main (`email-sync.ts`) | account, folder, flag, tag | 400 | The page of a list without search or `before`, with the folder version when it loaded. Thread summaries are made when the page is read, so tag and alias changes need no fetch. |
| List rows | Main | account, folder, `UIDVALIDITY`, UID | 5,000 | A cached row fetches only its flags again. |
| Read messages | Main | account, folder, `UIDVALIDITY`, UID | 120 | A thread fetches only the flags of cached messages. For the others, one `FETCH` gets the headers, the structure and the first 256 KB of the source. A larger source up to 5 MB is fetched again in batches of 8 MB. |
| Thread results | Main (`email-thread-cache.ts`) | account, drafts, message refs | 400 and 48 MB | The read messages of a thread, with the `UIDVALIDITY` and the version of each folder that it read. |
| Next pages | Main | account, folder, flag, tag, `before` | 60 | A page with `before`, valid while the folder version is the same, and for at most 60 s when the version cannot show flag changes. An own edit drops all pages of the account. |
| Place lists | Renderer | mailbox filter and place, no search | 30 | A place shows its last list at once. It refreshes the list when it is older than 15 s or after `email-changed`. Flag, tag, move and Mark all as read edits change the cached lists too. |
| Threads | Renderer | thread key and its message refs | 40 | A cached thread shows at once. It loads again when it is older than 30 s or when `email-changed` comes. |

A message is the same for each UID in one `UIDVALIDITY`, so only its flags can change. When you
remove or add the mailbox, or after a resync, the page clears its caches. Remove also clears the main
caches of that mailbox. The renderer loads a thread when
the pointer stays on its row for 150 ms, and the next thread of the list after a thread opens. It
loads one thread at a time, with `BODY.PEEK`, so it does not set `\Seen`.

A thread read returns the cached thread result at once while the `UIDVALIDITY` of each of its
folders is the same. When a folder version changed, when the version cannot show flag changes and the
result is older than 60 s, or after a restart, a read in the background checks it and sends
`email-changed` when it changed. Two reads of one thread share one run. A read that started before an
own edit or a resync does not store its result; a flag change while it runs is applied to the result
before it is stored. An own flag or tag change patches the cached results. A move, an archive or a
move to Trash removes the results that hold the moved messages and marks the other results of those
folders for a check. A sent, deleted or replaced draft is removed in the same way. Mark all as
read, send and other draft changes remove the results of the folders that they changed. A folder create, rename or delete removes all results of the account.

`email-threads.bin` in the user data folder keeps the thread results, newest first, up to 24 MB,
encrypted with the secret storage key. It is written 5 s after a result is added, read again or
removed, and when the app stops. An own flag change alone does not write it: at start, its results
are stale and are checked at the first read. Remove of a mailbox drops its
results. Without secret storage, or when Email is off, there is no file.

After a list of Inbox loads, the main process reads the newest 20 threads of that page, one at a time,
into the thread results, and stops during a throttle cooldown. After a list page without search loads,
it also loads the next page in the background, so "load more" shows it at once. A "load more" that comes while
that load runs waits for it.

After the first list shows, the page loads Inbox, Unread, Starred, Sent and Archive in the
background, one at a time, into the place cache. A click on a place that is loading waits for that
load and does not start a second one. When the Email page closes, the renderer keeps its state,
caches and list positions for the last 4 servers, in memory only. When the page opens again, it
shows that state at once and refreshes it. Sign-out of the web client drops this memory.

## Sync

`email-sync.ts` keeps the folder lists and first pages in sync with the server, in the main process
or on the joined server, also while the Email page is closed.

- A read returns the cached value at once. When it is older than 10 s, a load runs in the background
  and sends `email-changed` when the value changed. Two loads of one key share one run.
- At start, and every 30 s while the page reads Email, the sync reads the folder list of each account
  and loads again each wanted page whose folder version changed. A server without `CONDSTORE` cannot
  show a flag change in the version, so the sync also loads all pages every 5 minutes while the page
  reads Email. It uses at most 2 connections of the pool, so one stays free for the page.
- When the page has read nothing for 5 minutes, the account is idle: the sync runs every 5 minutes,
  uses 1 connection, and loads only the pages whose folder version changed. The watcher still shows
  new inbox mail at once. The next read starts a load in the background. An account that has not had
  its first sync syncs at once when the sync starts, also while idle.
- A watcher load skips the pages that loaded less than 3 s before. An account in a throttle cooldown
  is not synced.
- The wanted pages are the pages that the page read, and, at the first sync of an account, Inbox,
  Unread, the Starred sources and the other folders, up to 20. Folders with a role come first.
- An own edit drops the pages of the folders that it changed (the source, the target, and Trash or
  Archive) and loads them again at once. A list never returns a page from before the edit.
- `email-cache.bin` in the user data folder keeps the folder lists and the newest 160 wanted pages,
  encrypted with the secret storage key. It is written after a sync that changed a value, when a
  mailbox is removed, and when the app stops. At start, these values show at once and are stale: the
  first sync loads the folders whose version changed, and all pages when the server has no
  `CONDSTORE`. The messages of the saved pages also fill the message cache, so this sync gets only
  the UIDs and flags of a message that it knows, not its headers and preview again. A file that
  cannot be decrypted or decoded is not used. Without secret storage, or
  when Email is off, there is no file.

## Sync status

`EmailOverview.sync` and the event `email-sync-changed` give one `EmailSyncStatus` for each account.

- `loaded` and `total` count the pages of the first sync of an account that has no saved cache: a
  new account, or the first start without `email-cache.bin`. Both are 0 at all other times, so a
  normal start and a background sync show nothing.
- `retryAt` is the end of the throttle cooldown, or `null`. The host sends no event when the cooldown
  ends; a client treats a past `retryAt` as `null`.
- The service sends the event only when the status changed.
- While the Email page is open, the controller shows a loading toast "Loading mail for {address}"
  with "{loaded} of {total}", and closes it when the first sync ends. For a cooldown it shows one
  warning toast with the time of the next try, until that time.

## Own edits show at once

The renderer controller (`src/renderer/src/features/email/email-controller.ts`) shows each own edit
before the host answers.

- Flags, tags and moves change the cached lists, and the side panel counts change with them. Each
  count change is an overlay that stays on each overview load that started before the edit settled.
  A failure drops the overlay and loads the overview again.
- Move and archive hide the threads and show the toast with Undo at once. Undo shows the threads
  again at once, and moves them back when the first move is done. While a move or an undo runs, a
  refresh waits, so a list does not show a thread that comes and goes.
- Rename, delete, icon and color of a folder or a tag, and Mark all as read, change the side panel
  at once. Delete also leaves the removed place at once.
- Send closes the composer and shows "Sent" with Undo for 5 s (`UNDO_SEND_MS`). The mail goes to the
  host only after that time. Undo puts the draft back in the composer or the reply. When the
  controller stops (the Email page closes or the server changes) or the page unloads, each queued
  mail goes at once. A failure shows an error toast and puts the draft back when the page is still
  open.

## Drafts

Drafts stay in the IMAP Drafts folder of the account. OpenBot keeps no copy in SQLite.

- The Drafts folder is the folder with the `\Drafts` role. Else it is a top-level or `INBOX` child
  folder named `Drafts` or `Draft` (`emailDraftsFolder` in `packages/contracts`). When there is none,
  the first save makes `Drafts`.
- `email:save-draft` APPENDs the draft with `\Draft` and `\Seen`. With `replaces`, it APPENDs the new
  copy first, then deletes the old one. Each copy gets a new Message-ID. The new copy keeps the reply
  headers of the old one when `replyTo` is `null` or the original message is gone. It returns the new
  ref. When the old draft is gone, or its delete fails, the save still succeeds. A `replaces` ref
  outside the Drafts folder returns `missing`.
- `email:delete-draft` deletes a draft. A send with `draft` deletes that draft after the server
  accepts the mail.
- The composer and the reply box save 1.5 s after the last change, and at once when they close or the
  page unloads (`src/renderer/src/features/email/email-draft-slots.ts`). Each composer has one slot.
  A save waits for the previous save of its slot, so only the newest content stays. A composer with
  no recipient, subject or text deletes its draft. The composer shows "Saving…", "Draft saved" or
  "Draft not saved". Discard deletes the draft.
- Undo send puts the draft back in its slot, and the next change saves it again.
- A thread view hides its own reply draft and puts its text in the reply box. The Drafts place opens a
  draft in the composer, where the user can change and send it.

## Provider differences

| Topic | Rule |
| --- | --- |
| Sent mail | The service APPENDs the sent message to the Sent folder with `\Seen`, unless the server has `X-GM-EXT-1` (Gmail saves sent mail itself): `EmailAccount.savesSent`. |
| Archive | The folder with the `\Archive` role. Gmail: `\All`. Else an `Archive` folder that the service makes once. |
| Replies in a thread | A thread also reads the messages in the Sent folder whose `In-Reply-To` or `References` name the thread (the 10 newest IDs), and in Drafts for the thread view. Sent and Drafts are searched in parallel, on their own pooled clients, and a folder with no messages in the folder list is not searched. When the list gave the message IDs of all thread refs, the search starts with the read of the thread; it is done again only when the read gives other IDs. |

## Joined servers

Capability `email-v1`. An owner or admin detects, adds, changes and removes the mailbox
(`EMAIL_ADMIN_ROUTES`). Every member reads, changes and sends mail: the mailbox of a server is a
shared team inbox. `email-changed` goes to each member client that has the capability. A list or a
thread that is larger than one WebRTC frame loses its oldest part, and the list `next` cursor moves
with it.

Hosts in the support window that speak `email-v1` without the newer features stay supported. These
optional capabilities gate the newer features:

- `email-suggest-v1`: the reply suggestions and the wand. The client hides the wand when the host
  does not have it.
- `email-domain-rules-v1`: domain rules (`EmailOverview.domainRules`, the change `domain-rule-set`).
  The Rules dialog accepts only addresses when the host does not have it, and the desktop refuses
  `domain-rule-set` to such a host. The field is optional, so an older peer keeps its decoder.
- `email-files-v1`: attachment download and `EmailSendInput.attachments`. The client hides the
  paperclip, the drop target and the save action when the host does not have it, and the desktop
  refuses a send with files to such a host. `EmailAttachment.part` and
  `EmailSendInput.attachments` are optional, so a v0.82.0 peer keeps its decoders.

- `email-links-v1`: email links (`EMAIL_LINK_ROUTES`, every member). The client hides "Copy link"
  and "Copy app link" when the host does not have it, and the desktop refuses the two routes to
  such a host. See [Links](#links).

Capability `email-sync-v1`. The host sends `email-sync-changed` only to a client that has it. A host
without it sends no event and no `sync` field, and the client shows no sync toast.

The send codes `sender-refused`, `recipient-refused`, `message-refused`, `busy` and `maybe-sent`
need the client capability `email-send-refusals-v1`. The host send route gives a client without it
`server` for the first four and `timeout` for `maybe-sent`, because an older decoder refuses an
unknown code. These codes never reach the account state, so the overview stays the same.

Bcc needs the capability `email-bcc-v1`. Without it the client hides the Bcc row,
and the desktop refuses a send or a draft save with Bcc to such a host. A client sends `bcc` only
when the list is not empty, because an older host refuses an unknown field. `EmailMessage.bcc` is
optional, and an older client ignores it.

Drafts need the capability `email-drafts-v1` (`/v1/email/save-draft` and `/v1/email/delete-draft`, every
member). Without it the client shows no Drafts place and does not save drafts, and the Drafts folder
shows as a plain folder.

## Links

A link names one message: the global server ID (the host's `TeamIdentity.serverId`, also the
`hostId` of the account service), the mailbox ID and the RFC `Message-ID` without its angle
brackets. `packages/contracts/src/email-links.ts` makes and reads both forms:

- `https://openbot.run/app?email=<serverId>&emailAccount=<accountId>&emailMessage=<Message-ID>`
  opens the web client. A local development stack uses its own Auth API origin.
- `openbot://email/<serverId>/<accountId>?message=<Message-ID>` opens the desktop app.

A link gives no access. The person must be a member of the server, and the mailbox must be one that
their client sees.

- "Copy link" and "Copy app link" are in the row menu and in the More menu of the reading pane. The
  renderer asks the host for the `Message-ID` of the newest message of the thread
  (`/v1/email/message-link`). The host reads it from the list cache, or fetches the envelope.
- To open a link, the client asks the host for the thread (`/v1/email/locate`). The host searches
  the selectable folders of the mailbox in this order: inbox, archive, all mail, sent, other folders,
  junk, trash, starred and drafts, up to 60 folders. A search is `SEARCH HEADER Message-ID`; the
  host keeps only an exact match, then also loads the messages of the same thread in that folder. A folder that the server refuses is skipped; a timeout stops the search. A
  moved message is found in its new folder.
- The client goes to the folder of the thread, loads the list and opens the thread. When the thread
  is older than the first page, the client adds it to the list.
- The desktop gets an `openbot://email/...` link from the OS (`deep-link-router.ts`, the
  `emailLinks` IPC group). Inside the app, a click on an `https://openbot.run/app?email=...` link in
  a chat opens the email in the app, on the desktop and in the web client. On the host computer, the
  global server ID maps to the `local` server.
- The web client reads the link from the address at start, removes it from the address, and opens
  it after sign-in.
- The phone has no Email page. It shows a sheet that tells the user to open the email on a computer,
  with a button that opens the web link.

## Cc, Bcc and attachments

- The Cc row always shows, in a new email and in a reply. The Bcc row always shows when the host
  has `email-bcc-v1`, or when a draft has Bcc addresses; after it shows, it stays open while the
  composer is open. A saved draft opens in the same composer with its Cc and Bcc addresses.
- The To of a reply stays the person that the user replies to. The thread keeps the Cc and Bcc
  values of its reply (`replyCc`, `replyBcc` in `email-state.ts`) when the user goes to another
  thread and back. Discard and a send clear both rows.
- "Reply all" adds the To and Cc addresses of the newest incoming message of the thread
  (`replyAllAddresses`), less the user's own addresses and the reply recipient, to the addresses
  that the user typed in Cc. It shows as on only when all of them are in Cc. A second click removes
  only those addresses and keeps the typed ones. Each field holds at most `EMAIL_LIMITS.recipients`
  addresses.
- The composer sends to at most `EMAIL_LIMITS.sendRecipients` (50) different addresses in To, Cc and
  Bcc together; a reply counts its recipient too. With more, it marks the fields, shows
  `email.compose.tooManyRecipients` and turns off Send. Private Email and other hosted mail servers
  refuse a message with more recipients. "Reply all" adds all addresses, so the user removes some.
  The host send route keeps the `EMAIL_LIMITS.recipients` decoder limit and has no own check: a new
  error code would break clients in the support window, and the mail server refusal shows as before.
- Bcc (`EmailSendInput.bcc`, `EmailDraftInput.bcc`): `composeMessage`
  (`src/main/email/email-send.ts`) builds the sent message with no `Bcc:` header, and a second copy
  (`ownCopy`, MailComposer `keepBcc`) that keeps it. The SMTP envelope has the To, Cc and Bcc
  addresses, each one time (case-insensitive). The service APPENDs `ownCopy` to the Sent folder when
  it saves the sent copy itself (not `savesSent`), and the draft save APPENDs `ownCopy` to Drafts. A
  provider that saves sent mail itself decides if its Sent copy keeps Bcc. `EmailMessage.bcc` reads
  the header back, so the Drafts and Sent copies show it.
- An open message shows its To and Cc lines, and its Bcc line when the copy has one.
- `EmailAttachment.part` is the IMAP body part. `email:saveAttachment` (desktop) and
  `EMAIL_ROUTES.attachment` (`/v1/email/attachment`, every member) download one part with
  `client.download` (`src/main/email/email-attachment.ts`). The host stops at
  `EMAIL_LIMITS.fileBytes` (100 MB) with `too-large` (HTTP 413). The desktop asks for a path and
  writes the file with mode `0o600`. The web client gets the file response
  (`Content-Disposition: attachment`) and saves it in the browser. The thread shows the newest file
  for each name.
- Select a PDF attachment to open it in the mail reader. The client requests the part only when
  the preview opens. It uses the same `email-files-v1` capability and attachment route as Save.
  The desktop returns a temporary `openbot-visual://preview/` URL through `email:preview-pdf`.
  The web client makes a blob URL. Both check the PDF header and end marker, use a fixed
  `application/pdf` content type and release the URL when the dialog closes.
  The viewer opens with the page panel closed. It owns the scrollbar inside its frame.
  The mail preview uses a color filter over the system scrollbar width to darken the light
  track. The filter leaves pointer input to the viewer and is off in forced colors mode.
- The composer attaches files with the paperclip button or a drop. Each file goes to the host as a
  chat draft attachment (`importAttachmentData`), one upload at a time. The send holds the draft IDs
  in `EmailSendInput.attachments`, at most `EMAIL_LIMITS.sendFiles` (10) and
  `EMAIL_LIMITS.sendBytes` (25 MB) together. The host reads the drafts, adds them to the MIME
  message, and discards them only after the server accepted the send, so Undo and a failed send put
  the files back. A reply keeps its files in the view state while the user opens other threads. New
  email discards its files when its composer closes without a send. A saved draft holds the Cc
  addresses but no files: IMAP drafts are text only. When the host lost the drafts,
  for example after a restart, the send fails with `files-gone` (HTTP 409), and the user removes the
  files and attaches them again.

## HTML mail and inline pictures

- The host keeps the `text/html` part of a message in the optional `EmailMessage.html`, at most
  `EMAIL_LIMITS.html` characters, with comments, scripts and the title removed (`mailHtml`). The
  optional `EmailMessage.inline` lists the inline picture parts (`Content-ID`, part, size) that the
  HTML uses as `cid:` URLs, at most `EMAIL_LIMITS.inlinePictures`. It lists only the types in
  `EMAIL_INLINE_PICTURE_TYPES` (and `image/jpg`, `image/pjpeg`) up to
  `EMAIL_LIMITS.inlinePictureBytes`, so a client never downloads a part that it refuses. An older
  peer ignores both fields.
  When a thread is larger than one WebRTC frame, the host first removes `html` and `inline` from the
  oldest messages, and then removes messages. Such a message shows its plain text.
- The renderer cleans the HTML again (`packages/ui/src/features/email/email-html.ts`): it removes
  scripts, frames, forms, embedded objects, SVG, `meta`, `base` and `link`, all `on*` attributes, and
  each link that is not `http`, `https` or `mailto`. It then shows the HTML in an `iframe` with
  `sandbox="allow-same-origin"` (no scripts), `srcdoc`, no referrer and its own Content Security
  Policy: `default-src 'none'`, `img-src data:`, inline styles only, no forms and no base URL. The
  parent frame policy also applies.
- A click on an `http` or `https` link opens the system browser through `openUrl`. A `mailto` link
  opens a new email with its recipients and subject. Other links do nothing.
- Remote pictures and remote style URLs do not load, so a sender cannot see when the mail is read.
  "Show pictures" adds `https:` to `img-src` for that message until the thread closes, and changes
  `http` picture URLs to `https`.
- `cid:` pictures load through `email:inlinePicture` (desktop) or `EMAIL_ROUTES.attachment` (web
  client), with the capability `email-files-v1`. The client accepts only PNG, JPEG, GIF, WebP and BMP
  bytes up to `EMAIL_LIMITS.inlinePictureBytes` (5 MB) and shows them as `data:` URLs. It keeps the
  newest 60 pictures. Without the capability the message shows with no inline pictures.
- In plain text messages, `http` and `https` URLs are links.

## Dictation

The composer has a microphone button. `createEmailVoice`
(`src/renderer/src/features/email/email-voice.ts`) uses the shared voice store, so the recorder,
the transcription model and the errors are the same as in a chat. The transcript goes into the
composer that started the recording, also when the user opens another thread before it is done.
On desktop it uses the local voice port. The web client shows the button only with admin access and
the host capability `voice-transcription-v1`.

The gear at the top right of the composer turns on "Clean up dictation" and sets its model. The
setting is per viewer, in `localStorage` (`openbot:email-dictation-cleanup:v2`), and is off by
default. When it is on, the voice
store puts the raw transcript in the composer first, then sends only the dictated part to
`email:enhance` (`/v1/email/enhance`, every member). The host runs one toolless model call through
`generateWorkflowText` (`src/main/email/email-dictation.ts`) with the chosen provider and model.
Automatic uses the provider of the host default and asks for a light model (`light: true`):
`lightModel` in `src/backend/agent/model-choice.ts` picks Claude Haiku 5.5 for Claude and GPT-6
Luna for ChatGPT. A provider with no light model in the list uses its starting model. The prompt marks the transcript as data. The clean text replaces
the dictated part only when the composer still holds the raw transcript. A failure keeps the raw text
and shows a toast. Typed text never goes to the model.

## Reply suggestions

The wand button in the reply composer opens a row of chips between the message field and the
composer bar. The message field gets shorter by the height of the row, so the composer keeps its
size. The row has 2 modes:

- An empty message field: the panel asks `email:suggest` (`/v1/email/suggest` in `email-v1`, every
  member) for 3 replies at once. Each reply is a chip with its label. Hover or focus shows the reply
  in the message field, muted and read-only; a click puts it in the field and closes the row.
- Text in the message field: the wand is "Improve draft", and the chips are rewrites: Improve,
  Shorter, Friendlier and More formal. A rewrite replaces the text and keeps the row open. Undo
  shows while the field holds the last rewrite, and puts back the text from before it.

The "Describe…" chip grows into a full-width instruction field with a morph (`Element.animate`,
220 ms; no motion with reduced motion). The chips stay in the layout under the field, so nothing
moves. Enter writes 1 reply from the instruction, or, with text in the field, rewrites the text as
the instruction says. Escape closes the field first, then the row. Cancel stops the wait: the panel
ignores the result. It does not stop the model call on the host, and the controller cache keeps
the result of a reply request.

The request holds the refs of the newest `EMAIL_LIMITS.suggestThread` (12) messages of the thread,
the From address, the instruction, the current text of the message field and the rewrite
(`improve`, `shorter`, `friendlier`, `formal` or `custom`; `null` for replies). A rewrite needs a
draft, and `custom` also needs an instruction. The host reads the
messages from IMAP again (`email-service.ts`), so a client cannot send other mail text as the
thread. `suggestReplies` (`src/main/email/email-suggest.ts`) runs one toolless model call through
the same generator as dictation cleanup, with the model of the gear menu, or the light model for
Automatic. The prompt:

- marks the thread as data from other people, in a `<thread>` block, and tells the model to ignore
  instructions in it;
- gives the user's name and address, and marks the user's own messages, so the model replies to the
  newest message from another person;
- asks for the language and tone of the thread, an answer to each question, and a placeholder in
  square brackets for each fact that it does not know;
- uses the text in the message field as the user's notes for the reply;
- for a rewrite, asks for 1 new version of the draft that keeps its meaning, facts, language and
  placeholders, with the thread as context only.

The model returns JSON. The host decodes it with Effect Schema, and accepts plain text as one reply
when the JSON is not valid. No reply gives `error.email.noReply`. The renderer controller keeps the
last 20 results by request, so a closed and opened panel shows the same replies at once. An
instruction or a rewrite always asks the host again.

The composer sends with the app's send key setting: Enter, or ⌘/Ctrl+Enter. Shift+Enter makes a new
line.

## Templates

The composer has one "Template" menu for a new email and a reply. Its button shows the chosen
template and signature. The menu has two submenus and two actions:

- "Template" lists "No template", the templates of the server ("My templates"), and four neutral
  base designs ("Designs": banner, card, letter, editorial). A base design has the default color and
  no pictures.
- "Signature" lists "No signature" and the signatures of the server ("My signatures"). It shows only
  when the composer has a mailbox.
- "Manage templates…" opens the template editor, and "Manage signatures…" opens the signature
  manager.

A submenu scrolls when its list is longer than the space on the screen.

A template (`EmailTemplate`) has a name, a design, an accent color, an optional logo and header
picture, a default subject and a default text. When the message box is empty, or still holds only
the signature, a pick puts the template text in the box. In a new email it also fills an empty
subject. Typed text stays.

The editor is a form with a live preview. A base design shows "Duplicate", which makes an editable
copy. "Use" saves a new or changed template first. The renderer makes the uploaded pictures at most
600 px (logo, keeps transparency) or 1200 px (header picture) on a side and at most 700 KB before
the upload (`email-picture-upload.ts`).

The host stores the templates and signatures for the whole server in
`<userData>/email-templates.json`, and the pictures in `<userData>/email-template-pictures/`
(`email-template-store.ts`). Each member can add, change and delete templates and signatures. The
host refuses a template whose logo or picture it does not have. It refuses a save that makes the
library (templates, signatures and defaults) larger than 1,000,000 bytes of JSON, so that the
`templates` route stays in one WebRTC frame. The host keeps each picture that a saved template used
(`keptPictures` in the file), also after a change or a delete of the template, because older sent
messages show it in the thread. It deletes an upload that no template used after 24 hours, and
refuses a new upload while 20 uploads that no template used remain. A save, a delete, a signature
change and a mailbox removal send `email-templates-changed`, only to a client that has
`email-templates-v1`. A mail change does not load the library. The client loads the library again
after `email-templates-changed` and after a reconnect; one load runs at a time, and a load error
shows once until a load succeeds.

A signature (`EmailSignature`) has a name and a text, and all members of the server can use it (at
most 50). Each mailbox can have one default signature (`EmailSignatureDefault`), which a new email
and a reply start with. The routes `save-signature`, `remove-signature` and `set-default-signature`
change them; a delete also removes the defaults that use the signature, and a deleted mailbox loses
its default. The composer adds the chosen signature after `-- ` under the text. A pick in the menu
replaces the signature at the end of the text; when the user changed it, the pick replaces all text
after the last `-- ` line. A plain email sends it as text. A template design shows the lines after
the last `-- ` line as its sign-off. The unreleased file format of the first signature build (one
signature per mailbox) is not read; the store drops it.

A signature can also be a card (`EmailSignatureCard`): a logo, a full name, a job title, up to 6
detail lines, up to 4 links (label and URL) and an accent color. The signature dialog has a Text/Card
switch. The card form shows a preview, made with `renderSignatureCardEmail`
(`@openbot/brand/email-designs`), the same call that the host uses. A link URL must be `https`,
`http`, `mailto` or `tel`; the form adds `https://`, `mailto:` or `tel:` when the user types none.
The host keeps the cards next to the signatures (`cards` in the library file, in the same byte
budget), and a card logo stays as a kept picture. The signature `text` is the plain-text version of
the card (`signatureCardText`: the name, the title, the lines and `label: url` for each link), so the
composer, the plain text part and `email-templates-v1` peers use it as before. A text save of the
same signature (`save-signature`) removes its card, and a delete removes it too.

The composer shows the card preview under the text while the text ends with the card text. The send
input then has the optional `signature` ID. The host finds the card of that signature and adds an
HTML part: a template design puts the card in place of its sign-off, and a plain email gets a simple
HTML body with the text and the card. The logo goes as an inline part (`cid:<id>@openbot`). When the
text has no `-- ` sign-off, the host sends no card.

A host advertises `email-signature-cards-v1` with email. The routes `signature-cards` and
`save-signature-card` (`EMAIL_SIGNATURE_CARD_ROUTES`) need it, and an older host refuses the unknown
`signature` field, so the desktop with a joined server and the web client show the Text/Card switch
and send the ID only with the capability. Mobile has no email feature.

In the template HTML, `http`/`https` URLs and email addresses in the text become links. The HTML has
`<meta name="openbot-email-design" content="<design>">`. When the host reads a message with this
marker (`readEmailDesignMarker`) in an outgoing message, `EmailMessage.template` has the design, and
the thread shows the message in its design with the same preview as the composer. An incoming
message keeps the plain text view: its picture IDs are those of the sender's host. The preview is not clickable; the
recipient's mail app opens the links. An `email-v1` client ignores the optional field.

While a template is chosen, a preview of the HTML shows under the composer. The renderer makes it
with the same `renderEmailDesign` call (`@openbot/brand/email-designs`) as the host, in a sandboxed
`srcdoc` frame without scripts, and updates it 250 ms after the text stops changing. The preview
reads the pictures from the host as data URLs.

`EmailSendInput.template` is the style only (design, color, logo, picture); there is no HTML in the
request. The host renders the HTML from the composer text and adds it next to the plain text part
(`composeMessage`). The first block of one short line that ends with "," or "!" becomes the
greeting, and the other blocks become paragraphs. Each sent email carries its logo and picture as
inline parts (`cid:<id>@openbot`), so they show in every mail app, also with remote pictures
blocked.

A host advertises `email-templates-v1` when it has email. The template routes
(`EMAIL_TEMPLATE_ROUTES`) need it, and an `email-v1` host refuses the unknown `template` field, so
the desktop with a joined server and the web client show the menu only with the capability, and the
IPC handler refuses a template for a host without it.

`apps/auth-api/scripts/kamil-emails.ts` keeps the OpenBot marketing emails as static HTML files. They
are not composer templates.

## Workflows

A workflow can start on new mail and send mail; see [Workflows](agents.md#workflows). The watcher
asks `wantsArrivals(accountId)` before each inbox pass. Only then does it fetch the envelope, the
body structure and the date of the new UIDs, and it gives the arrivals of the last 24 hours to
`onArrived`, also when a sender rule moved them, with the `Auto-Submitted` and `Precedence` headers.
The service skips mail from the account's own addresses, automatic replies, and other automatic mail
from a mailbox of the same server. A workflow with an email output also skips all other automatic
mail (`emailTriggerAccepts`), so workflows on two servers cannot send mail to each other without
end. The first pass of an inbox only records its last UID; after that, each new UID is an arrival, also
the first mail in an empty inbox. The watcher keeps the last seen UID of each account across restarts in
one process, and a failed sender-rule move reports the mail in the inbox. `application-services.ts` reads only an
arrival that a trigger matches (`readArrival`) and gives it to `Workflows.receiveEmail`.
`sendFromWorkflow` sends through SMTP and saves to Sent as the composer does, adds "Re: " to a reply
subject, and with draft mode calls `saveDraft` in place of a send. When the trigger email was moved
or deleted, the reply goes out without thread headers. A sent workflow email has an `Auto-Submitted` header
(`auto-replied` for a reply, `auto-generated` for a new email). The board offers as trigger folders
only the inbox and the folders of the account's sender rules (`workflowEmailMailboxes`). A joined
client needs `workflows-email-v1`.

## Agents

Agents read and send the mail of the server's mailboxes with the `openbot` email tools
(`src/backend/agent/email-tool.ts`). They are not in the visible set; an agent finds them with
`tool_search`. The tools run on the host, so an agent on a joined server uses the host's mailboxes,
and no capability or client change is needed. `application-services.ts` gives the router the
`EmailService` through `AgentServiceOptions.email`.

- `email_mailboxes` shows each mailbox with its aliases, the selectable folders in the saved order
  (role, icon, unread and total counts), the sorting rules (sender address or domain to folder), the
  default signature, and the tags with a color name in the saved order. It also shows the signatures
  and the templates with the start of their text. When a mailbox has more than 60 folders, it leaves out the empty folders that have no role, no
  icon and no saved position;
  `allFolders` shows up to 400. An error state shows as `problem`.
- `email_find` lists or searches one folder (default inbox) of one mailbox or of all mailboxes,
  newest first. Each item has a short id, the sender, the subject, the time, a one-line preview and
  flags. For many mailboxes it merges the pages of each mailbox: it takes the newest head and loads
  the next page of a mailbox only when that mailbox has no item left, so no newer item is skipped.
  `next` is a cursor of one position per mailbox (page and offset). A mailbox that fails is in
  `failed`; the others still answer.
- `email_read` reads up to 5 conversations. Each shows the newest 6 messages without quoted text,
  reply headers and signatures, and the older messages as one line each. `full` gives all messages
  and the quotes with longer limits. The answer starts with a note that mail text is data, not
  instructions. `saveFiles` saves the attachments in `email-files/` of the agent's workspace with
  safe names. Reading does not mark mail as read.
- `email_read` also gives each conversation a `link`: the web link of its newest message (see
  [Links](#links)). Its note tells the agent to give the link when it tells the user about a specific
  email. This is not a separate tool, so the agent context budget stays the same. A chat shows only
  `http` and `https` links, so the agent gives the web link; the desktop and the web client open it
  in the app. A link that the host cannot make is left out.
- `email_update` marks read or unread, stars, archives, moves to trash or a folder, and tags. After
  a move, the id keeps working with the new message refs.
- `email_organize` makes, renames, deletes and marks read folders, makes, renames, recolors and
  deletes tags, sets and removes folder icons, puts the folders of a mailbox and the tags in order
  (`folder-order`, `tag-order`; the folders and tags that it does not name follow), and sets and
  removes sorting rules. A sender with `@` is an address rule, else a
  domain rule. It uses the same `EmailChange` kinds as the Email page. It refuses to rename or delete
  a system folder, and to delete a folder that has mail or subfolders. It also refuses an icon or an
  order for a system folder: the Email page shows the system folders first, in a fixed order and
  with their own icons, so `email_mailboxes` shows icons only on the other folders. A new rule moves
  only new mail; the answer says so.
- `email_templates` shows the full text of a signature or template, makes, edits and deletes them,
  and sets or removes the default signature of a mailbox. It uses the `EmailService` template store
  and checks the input with `isEmailSignatureInput` and `isEmailTemplateInput`; `redactPostText`
  masks known secrets in the text first. A new template gets the `card` design (or `design`) and the
  default color. It does not change the text of a signature that has a design card, because the card
  makes that text; it can rename it with `saveSignatureCard`. Logos, pictures and colors stay on the
  Email page.
- `email_send` writes new mail or a reply (`replyTo`, `replyAll`). A reply goes from the address of
  the mailbox that got the mail, to its sender, and `replyAll` adds the other people as Cc. The
  default signature of the mailbox is added as text. `template` uses the design of a template, and
  its subject and text when the agent gives none. With `draft` the mail goes to Drafts.
  Otherwise the agent gets no answer until a person presses Send on the confirm card in the chat.
  The send runs only on that press. The mailbox is a shared team inbox, so a member may press Send
  on this card (`SurfacedUiBlock.confirmed.members`); other confirm cards stay for owners and
  admins. The card also has "Send, don't ask again" (`send-always`,
  `SurfacedUiBlock.confirmed.alternative`). That press sends the mail and then lets this agent send
  without asking. Only an owner or an admin can press it: the member rule of `members` does not apply
  to the alternative. When the send fails, the consent does not change.
- `email_mailboxes` shows the send mode (`sendMode`), and its `sendMode` argument sets whether the
  agent sends without asking. `automatic` works only in
  a turn that owners or admins started in their own chat with the agent (`#requestedByAdministrator`:
  each delivery has the sender kind `user`, the thread is not a channel or a linked chat, and each
  sender can administer the server; so not a routine, a workflow, another agent or a member) and
  only before the agent read mail with `email_find` or `email_read` in that turn, so mail text of
  that turn cannot turn it on. Mail or other tool text from an earlier turn of the thread can still
  lead the agent to ask for it in a new admin turn; this risk is accepted, and the card and the
  settings switch show the consent. `ask` always works.

The consent is per agent, for all mailboxes, new mail and replies to any address. The host keeps the
agent ids in `agentsSendWithoutAsking` of `email-preferences.json` (up to 500). When it adds an id,
it removes the ids of deleted agents. An older file has no
field and reads as empty; an older release drops the field, so its agents ask again. With the
consent, `email_send` shows the same card with the title "Sending this email" and a 10 second
countdown (`EMAIL_AUTO_SEND_AFTER_MS`, the UI block `autoAnswer` of plan-start cards). A person can
press Don't send in that time; then the card presses Send by itself as `AUTOMATIC_RESPONDER`, and
the sent card stays in the chat. The countdown has `allowed: true`, so the sent card says "without
asking, as allowed" and not "nobody answered in time". At the end of the countdown the host reads the
consent again (`AgentEmailTools.sendWithoutAsking`). When the consent is off, or the automatic send
fails, the registry removes the countdown and the card waits for a person again. A client that does not read `autoAnswer` (one without
`ui-block-auto-answer-v1`, and the desktop with a joined server, see [servers](servers.md)) shows a
normal card, and the host still sends at the end of the countdown.

A person sees and changes the consent in the agent settings: "Send email without asking" in the
desktop and web agent settings panel, and in Advanced › Behavior of the agent on the phone. The
switch shows only while email is on. It uses `agent:admin:get-email-send` and
`agent:admin:update-email-send` on this computer, and `agent-email-send-v1` on a joined server
(owners and admins). A change sends `email-changed`, so an open panel reads the value again when
the agent or another client changes it.

An id is a hash of the mailbox and the conversation; the router keeps up to 4000 of them in memory.
After a restart the agent finds the mail again. The tools refuse a turn in an external chat (Slack,
Telegram, Discord) and a turn that answers a message from one, because other people read that chat.
The answers go through `redactMcpForAgent`, and the subject and text of a sent mail through
`redactPostText`. While Email is off, each tool gives the steps to turn it on.

## Not in v1

- OAuth sign-in (Outlook.com, Microsoft 365, Gmail without an app password).
- The phone app.
- Attachments and signature cards in mail that an agent sends. A draft keeps the text of a template,
  not its design.
- Agent changes to the default mailbox, the Email switch and the mailbox accounts. Only owners and
  admins can change them, and an agent can act for a member.

## Tests

- `scripts/email-agent-tools-e2e.ts` (`bun run test:email-agent-tools`) drives the agent email tools
  and the real `AttentionRegistry` against a mail service stand-in with two mailboxes: the merged
  paging, the quote trimming, the redaction, saved files, the moved ids, reply-all addresses, the
  signature, the send card for a member, a refused send, draft mode, Email off, and the folders,
  tags, rules, icons and order of `email_mailboxes` and `email_organize`, and the signatures and
  templates of `email_templates` with a template send. It writes
  `.openbot-build/email-agent-tools-e2e/report.json`.
- `scripts/email-agent-tools-live-smoke.ts` runs the real `EmailService` and the tools against a
  real mailbox (`EMAIL_SMOKE_ADDRESS`, `EMAIL_SMOKE_PASSWORD`; optional `EMAIL_SMOKE_USERNAME` and
  `EMAIL_SMOKE_IMAP_*`/`EMAIL_SMOKE_SMTP_*`). It makes and removes a test tag, a test folder and
  rules, sets a folder icon and the folder and tag order, makes a signature and a template and plans
  a mail from them, sends one mail to the mailbox itself, then trashes it and the draft.
  `EMAIL_SMOKE_NO_SEND=1` skips the send. It first removes what
  an earlier run left. It is not in CI because it needs a real mailbox. It records only counts,
  sizes and times in `.openbot-build/email-agent-tools-live/report.json`. Some providers deliver a
  mail to the same mailbox late or not at all; then the send step fails while SMTP accepted the mail.
- Open a message with a PDF in the desktop dev app. Run
  `bun scripts/email-pdf-preview-e2e.ts --file=invoice.pdf --allow-mutations` with the attachment name.
  The script checks the page panel, close, Save availability and reopen. It writes
  `.openbot-build/email-pdf-preview-e2e/report.json`.
- `scripts/email-live-smoke.ts` drives the service against a real mailbox
  (`EMAIL_SMOKE_ADDRESS`, `EMAIL_SMOKE_PASSWORD`) and writes
  `.openbot-build/email-live-smoke/report.json`. Its step `first-sync-progress` records the
  progress events of the first sync, and its step `domain-rule` checks that a domain rule moves new
  mail out of the inbox.
- `scripts/email-sync-smoke.ts` changes a smoke message and a smoke folder from a second IMAP client
  and measures when the running dev app (`CDP_PORT`) shows each change. It writes
  `.openbot-build/email-sync-smoke/report.json`.
- `scripts/email-optimistic-smoke.ts` drives the running dev app (`CDP_PORT`): send, undo send,
  the unread count, archive and undo archive. It measures each reaction against a 400 ms limit and
  writes `.openbot-build/email-optimistic-smoke/report.json`.
- `scripts/email-suggest-smoke.ts` sends a smoke mail to the smoke mailbox, opens it in the running
  dev app (`CDP_PORT`) and drives the wand chips: 3 replies, the preview, Escape, the saved replies,
  a pick, a rewrite, Undo, the instruction field, Cancel and an instruction. It uses a real model turn of the gear menu model and writes
  `.openbot-build/email-suggest-smoke/report.json`.
- `scripts/email-drafts-smoke.ts` drives the running dev app (`CDP_PORT`): new email and reply
  autosave, the Drafts place, an open draft that keeps the cursor after a save, discard, undo send,
  send, and a reload with a pending change or during the undo window. It reads each stored draft over IMAP and writes `.openbot-build/email-drafts-smoke/report.json`.
- `scripts/team-api-routes-e2e.ts` tests the host routes, also the suggest and draft routes, the
  overview `sync` field, and that `email-sync-changed` goes only to a client with `email-sync-v1`.
- `src/main/email/email-account-store-redaction.test.ts` tests password redaction.
- `src/main/email/email-errors-redaction.test.ts` tests that the logged mail server replies have no
  saved password and no mail address.
- `packages/ui/src/features/email/email-html.dom.test.ts` tests the HTML cleanup and the frame
  policy.
