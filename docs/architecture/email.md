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

## Experimental switch

The page is experimental. An owner or admin turns it on in Server Settings > Experimental > Email
(`ServerEmailSetting`). The switch is per server: `EmailSettings { enabled }` through
`email.settings` and `email.setSettings`, and on a joined server through `EMAIL_ROUTES.settings`
(every member) and `EMAIL_ROUTES.setSettings` (owner or admin). While it is off, the page rail does
not show Email, an open Email page closes, and the host stops the inbox watcher and closes its IMAP
and SMTP connections. The accounts, the tags and the rules stay. The service refuses every other
operation with `missing` while the switch is off, so that no request fills the sync caches or
writes `email-cache.bin` again. A change sends `email-changed`, so each client reads the switch
again.

## Data

A server has at most one mailbox (`EMAIL_LIMITS.accounts`). An add while a mailbox exists fails with
`server`. Remove the mailbox to connect another one.

- `email-accounts.json` in the user data folder: a versioned file with the accounts. The password is
  encrypted with the operating system's secret storage and registered for redaction when it is read
  or saved. An update that changes the IMAP or SMTP server must give the password again, so that
  the saved password never goes to a new server. A damaged file makes the store read-only, so that a save cannot overwrite it.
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
  `folderPath`) and folder icons (`accountId`, `path`, `icon`: one emoji). A folder rename or delete
  moves or removes its icon and the icons of its subfolders. A file without `icons` reads as no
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
  opens.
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
- New email lists the primary address and the aliases in its From menu. A reply shows a From menu
  only when the account has aliases or `catchAll`. With `catchAll`, the menu has "Other address", a
  field for the part before `@`. A reply starts on the primary address or an alias that got the
  newest message of the thread (To or Cc), else the address of the newest sent message; then, with
  `catchAll`, the same search for an address on the domain; else the primary address.
- A watcher keeps one more connection in IDLE on the inbox (NOOP every 2 minutes when the server has
  no IDLE). New mail applies the sender rules. New mail, an expunge and a flag change load the cached
  inbox pages again at once and send `email-changed` when they changed. After a failure it waits
  30 s, and doubles the wait up to 5 minutes.
- Errors map to `EmailErrorCode`. The message is a catalog key. Server text never reaches the user
  or the log.

## Caches

Only the folder lists and the first pages are written to disk (see Sync). All other caches are in
memory only.

| Cache | Where | Key | Size | Notes |
| --- | --- | --- | --- | --- |
| Folder lists | Main (`email-sync.ts`) | account | all accounts | Each folder has a version from `STATUS`: `UIDVALIDITY`, messages, unseen, `UIDNEXT` and `HIGHESTMODSEQ`. |
| First pages | Main (`email-sync.ts`) | account, folder, flag, tag | 400 | The page of a list without search or `before`, with the folder version when it loaded. Thread summaries are made when the page is read, so tag and alias changes need no fetch. |
| List rows | Main | account, folder, `UIDVALIDITY`, UID | 5,000 | A cached row fetches only its flags again. |
| Read messages | Main | account, folder, `UIDVALIDITY`, UID | 120 | A thread fetches only the flags of cached messages, and the sources of the others in batches of 8 MB. |
| Place lists | Renderer | mailbox filter and place, no search | 30 | A place shows its last list at once. It refreshes the list when it is older than 15 s or after `email-changed`. Flag, tag, move and Mark all as read edits change the cached lists too. |
| Threads | Renderer | thread key and its message refs | 40 | A cached thread shows at once. It loads again when it is older than 30 s or when `email-changed` comes. |

A message is the same for each UID in one `UIDVALIDITY`, so only its flags can change. When you
remove or add the mailbox, or after a resync, the page clears its caches. Remove also clears the main
caches of that mailbox. The renderer loads a thread when
the pointer stays on its row for 150 ms, and the next thread of the list after a thread opens. It
loads one thread at a time, with `BODY.PEEK`, so it does not set `\Seen`.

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
- At start, and every 30 s, the sync reads the folder list of each account and loads again each
  wanted page whose folder version changed. A server without `CONDSTORE` cannot show a flag change in
  the version, so the sync also loads all pages every 5 minutes. It uses at most 2 connections of the
  pool, so one stays free for the page.
- The wanted pages are the pages that the page read, and, at the first sync of an account, Inbox,
  Unread, the Starred sources and every other folder, up to 80.
- An own edit drops the pages of the folders that it changed (the source, the target, and Trash or
  Archive) and loads them again at once. A list never returns a page from before the edit.
- `email-cache.bin` in the user data folder keeps the folder lists and the newest 160 wanted pages,
  encrypted with the secret storage key. It is written after a sync that changed a value, when a
  mailbox is removed, and when the app stops. At start, these values show at once and are stale: the
  first sync loads the folders whose version changed, and all pages when the server has no
  `CONDSTORE`. A file that cannot be decrypted or decoded is not used. Without secret storage, or
  when Email is off, there is no file.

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

## Provider differences

| Topic | Rule |
| --- | --- |
| Sent mail | The service APPENDs the sent message to the Sent folder with `\Seen`, unless the server has `X-GM-EXT-1` (Gmail saves sent mail itself): `EmailAccount.savesSent`. |
| Archive | The folder with the `\Archive` role. Gmail: `\All`. Else an `Archive` folder that the service makes once. |
| Replies in a thread | A thread also reads the messages in the Sent folder whose `In-Reply-To` or `References` name the thread. |

## Joined servers

Capability `email-v1`. An owner or admin detects, adds, changes and removes the mailbox
(`EMAIL_ADMIN_ROUTES`). Every member reads, changes and sends mail: the mailbox of a server is a
shared team inbox. `email-changed` goes to each member client that has the capability. A list or a
thread that is larger than one WebRTC frame loses its oldest part, and the list `next` cursor moves
with it.

## Dictation

The composer has a microphone button. `createEmailVoice`
(`src/renderer/src/features/email/email-voice.ts`) uses the shared voice store, so the recorder,
the transcription model and the errors are the same as in a chat. The transcript goes into the
composer that started the recording, also when the user opens another thread before it is done.
On desktop it uses the local voice port. The web client shows the button only with admin access and
the host capability `voice-transcription-v1`.

The gear at the top right of the composer turns on "Clean up dictation" and sets its model. The
setting is per viewer, in `localStorage` (`openbot:email-dictation-cleanup`). When it is on, the voice
store puts the raw transcript in the composer first, then sends only the dictated part to
`email:enhance` (`/v1/email/enhance`, every member). The host runs one toolless model call through
`generateWorkflowText` (`src/main/email/email-dictation.ts`) with the chosen provider and model, or
with the host default for Automatic. The prompt marks the transcript as data. The clean text replaces
the dictated part only when the composer still holds the raw transcript. A failure keeps the raw text
and shows a toast. Typed text never goes to the model.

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
refuses a new upload while 20 uploads that no template used remain. A save, a delete and a signature
change send `email-changed`. The client loads the library again after `email-changed` and after a
reconnect; one load runs at a time, and a load error shows once until a load succeeds.

A signature (`EmailSignature`) has a name and a text, and all members of the server can use it (at
most 50). Each mailbox can have one default signature (`EmailSignatureDefault`), which a new email
and a reply start with. The routes `save-signature`, `remove-signature` and `set-default-signature`
change them; a delete also removes the defaults that use the signature, and a deleted mailbox loses
its default. The composer adds the chosen signature after `-- ` under the text. A pick in the menu
replaces the signature at the end of the text; when the user changed it, the pick replaces all text
after the last `-- ` line. A plain email sends it as text. A template design shows the lines after
the last `-- ` line as its sign-off. The unreleased file format of the first signature build (one
signature per mailbox) is not read; the store drops it.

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

## Not in v1

- OAuth sign-in (Outlook.com, Microsoft 365, Gmail without an app password).
- Attachment download and send. The page shows the names and sizes.
- The phone app.
- Agent access to mail.

## Tests

- `scripts/email-live-smoke.ts` drives the service against a real mailbox
  (`EMAIL_SMOKE_ADDRESS`, `EMAIL_SMOKE_PASSWORD`) and writes
  `.openbot-build/email-live-smoke/report.json`.
- `scripts/email-sync-smoke.ts` changes a smoke message and a smoke folder from a second IMAP client
  and measures when the running dev app (`CDP_PORT`) shows each change. It writes
  `.openbot-build/email-sync-smoke/report.json`.
- `scripts/email-optimistic-smoke.ts` drives the running dev app (`CDP_PORT`): send, undo send,
  the unread count, archive and undo archive. It measures each reaction against a 400 ms limit and
  writes `.openbot-build/email-optimistic-smoke/report.json`.
- `scripts/team-api-routes-e2e.ts` tests the host route.
- `src/main/email/email-account-store-redaction.test.ts` tests password redaction.
