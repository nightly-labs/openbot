# Privacy

OpenBot is local-first, but it is not offline-only. Agent workspaces, conversations, attachments,
browser data, and team data stay on the computer that runs OpenBot. The one exception is the
encrypted copy that the signed-in mobile app keeps of what it shows (see the mobile section below).
The optional OpenBot account
service stores the minimum central data needed for email sign-in, account avatars, remote host
configuration, memberships, invitations, ownership transfers, logical sessions, and the account's
product analytics answer. An ownership transfer keeps the server, the email that the owner entered
and the two accounts, also after it ends, so that a server plan of the earlier owner still counts
for the server.

When you delete the default local server, OpenBot keeps its database, chats, messaging credentials,
provider history and managed agent folders on this computer for 30 days. In **Your settings → General**,
the owner can restore the server or move the files to the system Trash sooner. Otherwise OpenBot
moves the files to the system Trash on the first start after 30 days. OpenBot pauses this step
if a file conflict prevents recovery. If you start a restore, OpenBot keeps the files until you
finish the restore or move them to the Trash. The system controls when
it empties the Trash.

The optional browser client at `/app` connects to the computer that runs OpenBot. Conversation
and attachment data travel through the existing encrypted host connection, not through the
account Worker. The browser keeps chat pages, drafts, search results, and file previews in memory;
it does not create a persistent offline chat cache. Files that the user downloads are saved by
their browser. The host must stay online. An owner or admin can manage members and invitations from
the browser; these requests go to the account Worker, as they do from the desktop app. A signed-in
user can also change the display name and avatar and disconnect account sessions from the browser;
these requests and the avatar image go to the same account Worker as from the desktop app. Host
settings, such as MCP servers and the server's hosted sites, travel through the encrypted host
connection. A hosted site belongs to the server that published it. When the computer that runs
OpenBot is a registered server, its site requests to the account Worker also send that server's id and
machine token. The account Worker already holds both, and uses them only to find the server and its
plan's site limit.
A Dashboard page stays on the host. Members with access to the agent can read it. An owner or
admin can publish a copy or ask the agent to publish its own page in a direct OpenBot chat. The
host removes known secret formats and uploads one HTML file to the account Worker. Anyone with
the public link or the site address can open an unprotected copy. The `openbot.run/artifacts/`
link redirects visitors to the report on its own `openbot.site` address. The redirect asks search
engines to exclude it. A visitor's browser can contact other sites to load images
or scripts that the report uses.

Edits stay private until an owner or admin updates the public copy. Changing or removing a password
also uploads the current page. A site expires 30 days after its last upload. When a member stops
publication or removes the page, the host deletes the site first. If you remove an agent while the
host is offline, its public sites can stay online. The host keeps their site IDs and tries to
delete the sites again at startup or sign-in.

For a password-protected page, the host derives a key from the password with PBKDF2-SHA256. It
encrypts the page with AES-256-GCM and uploads the encrypted content and an unlock page. The site
title is "Protected page". If you add a password later, the address can still contain words from
the original title. The visitor's browser decrypts the page. The host keeps the key and salt for
later updates. The publication form does not send the password to the account Worker. If you give
the password to an agent in chat, the chat and the model provider also receive it.

A Grok Bot export that a member imports into a joined server, from the desktop app or the browser, goes
to the computer that runs that server through the same encrypted host connection, not through the
account Worker. The host keeps the file only until the import ends, is cancelled, or expires.
When an owner or admin signs in to an MCP server, a provider or a connector of a joined server, or
opens a sign-in link that an agent of that server showed, and when a member signs in to an MCP
server of a joined server that lets members manage MCP servers, the sign-in page can open in the browser
of their own computer. That computer then sends the address the page returns to, which holds the
sign-in code, to the host through the same encrypted host connection, not through the account
Worker. A Slack or Discord install sends its sealed grant to the host on the same path; the user's
computer cannot open it. Neither computer logs the code, and the host keeps the grant.
When the sign-in to an MCP server of a joined server starts in the web client or the phone app, and
the server's authorization service accepts it, the sign-in page returns to an OpenBot page on
`openbot.run` (`/mcp-sign-in/web` or `/mcp-sign-in/app`) with the grant and the sign-in's random
state in its address. The site keeps and logs nothing. The web page gives them to the open OpenBot
tab in the same browser, which sends them to the host through the encrypted host connection; with
no such tab, it shows the address for the user to copy into OpenBot. The app address sends the
phone on at once to the OpenBot app, which sends them to the host the same way. The phone keeps the
server, the sign-in's random state and its relay ID for at most 10 minutes, until the sign-in ends.
The grant cannot be used without a code that only the host holds.
When a member of a joined server selects "Sign in on this computer" in that server's browser, the
desktop app opens the site in a window on their computer, with a session in memory only. When the
member selects Done, it sends the cookies of that site,
and of no other site, to the host through the same encrypted host connection, not through the account
Worker. The host sets them in the browser session of the tab: the shared session, which every agent
and member of the server can use, the session of an agent that has a browser session of its own, or
a named browser profile, which every agent assigned to that profile can use.
When the server tab still shows a sign-in step, the app also sends the address of the window's page,
and the server tab opens it.
Neither computer logs the cookie values. The desktop app then removes the window's session.
An owner or admin can give a named browser profile a proxy. The pages of that profile then go
through the proxy server that they chose, and that server can see which sites the profile opens.
OpenBot keeps the proxy password encrypted on the computer that runs OpenBot, sends it only to that
proxy, and does not log it or send it back to a client.
The desktop app, the web client and the mobile app send a new password to that computer only in a
save, through the encrypted host connection, and do not keep it.
An owner or admin of a joined server can also share the internet connection of their own computer
with that server. While their desktop app is open and sharing is on, the pages of the profiles that
use that computer go through it: the sites see the address of that computer, and the bytes go
through the encrypted host connection. That connection can use an OpenBot TURN or WebSocket relay.
The computer connects only to public internet addresses, so the server cannot reach its local
network. Neither computer logs the sites or the bytes. Stop sharing, or a closed app, stops it.
To show each server's state, the browser also keeps a status connection to each host of the account
that no tab has open, as the mobile app does; the host then shows the member as present. Host logos
come from the account Worker to members of the host, and the browser can cache them.

Browser email sign-in uses a persistent host-only `Secure`, `HttpOnly`, `SameSite=Lax` cookie.
Browser JavaScript cannot read the account credential. Trusted host public keys are stored in
local storage separately for each account. The shared file preview can also store its panel width.
The sidebar stores pinned agent and channel ids, collapsed section ids, and the selected channel id
for each account and host. The server rail stores the order of host ids for each account. The
browser also stores the chosen interface language and whether the completion sound is on. It stores
no message content.
Signing out revokes that credential's remote sessions and tells other open tabs to clear private
state. Host identity pins remain so a later sign-in cannot silently trust a replacement host key.
The web client records the product events that "Product analytics" describes. At sign-in it sends the saved first website visit
of the browser, described in "Product analytics", to the account service. It does not send email codes, credentials,
message content, file content, or search queries to telemetry.

Production builds of OpenBot desktop, the browser client at `/app`, the configured mobile app, and the website use a
self-hosted OpenPanel service for product analytics. Development builds, previews, tests, and Storybook do not send analytics.

The production account service also sends OpenPanel an event when a paid plan or a hosted server
changes: a Checkout starts or expires, a plan starts, changes, is cancelled or ends, a payment
succeeds or fails, a payment is refunded or disputed, the Customer Portal opens, or a hosted server is set up, fails to set up, stops
after no use, starts, becomes ready after a start, changes its machine, stops at the end of its plan, is renewed or is deleted.
It also sends these events for a license: a Checkout starts, the license starts, its number of
users goes up or down, its renewal is cancelled or resumed, it ends, or its payment succeeds, fails,
is refunded or is disputed.
It also sends an event when your OpenBot credits change: a credits Checkout starts, is paid or
expires, a refund or a lost dispute takes credits back, you move credits to or from a server, you
redeem a credit code, a license gives free monthly credits or they expire, or a workflow step or an agent's image or video
tool that uses OpenBot credits starts, is charged or ends with no charge. A credits event has your account ID (for a server step
that no member started, or a server's free credits, the account ID of the server owner), whether
the credits are personal or a server's, the number of credits, the currency and amount of a
payment, and for a generation the model, its kind (image or video), the resolution, duration,
number of results and audio setting that the step asked for, and the outcome. Each try to redeem a
credit code also sends an event with its result (for example redeemed, wrong code, ended, used, or
too many tries), the limit that stopped it, whether the code is for one account or for more, and the
campaign name that OpenBot gave the code. It does not have the prompt, the pictures, the result, the
job, the credit code, your network address, or the server ID.
Each event has your account ID and only fixed values: the action, whether it is a server plan or a
license, the plan, the number of license users, the billing period, the currency, the amount that
Stripe reports, the place in the app where the plans were opened, the server size, the start reason,
how long a start took, and an error code. It has
no email, name, Stripe ID or server ID, except the payment history event below. The desktop analytics setting does not stop these events,
because the account service sends them and not your computer.
When you pay for a plan or a license (it starts, each payment succeeds, it changes, or its renewal
is cancelled or resumed), or when you buy credits, the account service also sets your normalized account email on the OpenPanel
profile of your account ID, as the apps do at sign-in. It does this also when product analytics is
off on your devices, so that the paid account is not anonymous in the sales data. The email is not
copied into the events.

For each email that the account service sends from its mailbox (a sign-in code, an invitation, an
ownership transfer, a contact message, a welcome email for a server plan, a custom server notice,
or a license email), it sends OpenPanel one event with the kind of email and the result of the send. This
event has no account ID, email address, name or message content.

Every 5 minutes, each Signal host sends OpenPanel one event with the number of TURN relay allocations
and the number of Signal connections. It also has the number of webhook requests that Signal answered
in those 5 minutes, by HTTP status, and the average time it waited for a host. It has no account ID,
address, session, route, or message content.

The account service also records a return from Checkout without payment and later payment
recovery. Verified paid invoices for servers, licenses and OpenBot credits produce a revenue event in USD, with the original amount,
currency, and dated exchange rate. Refunds and disputes produce an event with the same USD amount,
currency, and dated exchange rate. Daily totals contain recurring revenue, overdue recurring
revenue, paid accounts, paid servers, scheduled cancellations, and license recurring revenue,
accounts and users. These totals have no account ID.
The service stores payment facts and a delivery ledger in D1 to prevent duplicate revenue events.
It does not send server identifiers or Checkout return tokens to OpenPanel. It sends Stripe
identifiers only in the payment history event: for each payment, failed payment, refund, dispute and
plan change, and once for each plan and license, this event has your account ID, the Stripe
subscription ID, the Stripe invoice, refund or dispute ID, the plan or the number of license users,
the billing period, the currency, the amount and its USD amount, the subscription status, the end of
the paid period, whether the renewal is cancelled, and the reason that a payment failed or a plan
ended. It has no email, name, card data or server ID.
An account deletion clears its profile reference and stops pending account event delivery.
You can delete your account in Settings > Profile when it pays for no plan, license or hosted server
and owns no server that has other members. The deletion happens 30 days later, and you can cancel it
until then. Then the account service deletes your name, picture, chat color, sign-ins, server
memberships and the servers that you own, and replaces your email with a placeholder. It keeps an
empty account record with its ID, and your billing records and invoices, because the law requires
them. Data on your computers and servers stays there.
Once a day, the account service sends OpenPanel the number of accounts that were active on the
day before, with no account ID. It counts each account once, on all its computers, phones and
servers. It does not count an account whose analytics answer is off, an account whose computer has
analytics off, or a member who has not turned analytics on.
Once a day, a server (a hosted server, a computer in server mode, or a server that you run) sends the
account service two counts for each closed day: the number of AI tasks that started on it, and the
number of different members who used it. It also counts, for each kind of app (phone, web, desktop,
watch, Chrome extension, or other), the members who used it from that app and the messages they sent
from it. Each app tells the server only its kind, with no device or install ID. The server sends the
counts with the session of the signed-in owner.
A plain desktop app does not send them. The account service checks that the account owns the server
and sends OpenPanel one event under the owner's account ID, with the day, the counts and whether
the server is hosted or run by the owner. It does not store the counts and sends no server ID, member
ID or member account. It does not send the event when the owner's analytics answer is off. The server
keeps the counts of the last 14 days on its disk until they are sent.
The account service also sends an event when it makes a new account (with the app used to sign in)
and when it saves the first website visit of an account. A payment event and a revenue event include
that first visit when the account has one.

## Google Meet

In an agent’s main chat, a Google Meet link by itself starts a guest join request.
You can also send `/meet` before the link or a short join request in English or Polish before or after it.
On a joined server, only the owner and administrators can start a call.
The host opens a private tab without your Google sign-in. Google receives the meeting code, the agent’s display name, and a video of the agent’s avatar.
Participants can see this name and picture. The picture includes a custom avatar if you set one.
Other messages with meeting links can go to the chat model. Older hosts without Meet support can also send the invitation to the model.
The avatar stays in place. Its ring brightens with speech and shows when the agent prepares a reply.
OpenBot does not use a physical camera or microphone. It keeps incoming audio in memory for transcription.
By default, Parakeet transcribes speech on the host. The host user, server owner or an administrator can select a different model for new calls or for one live call.
If they select Groq, ElevenLabs or a configured voice server, OpenBot sends speech segments to that provider for transcription.
A change during a call applies to new audio. Earlier segments can still go to the previous provider.
If the selected model fails, OpenBot tries local Parakeet. It does not send audio to another cloud provider.
The Meet setting is separate from dictation. OpenBot uses the audio indicators on participant tiles to estimate who spoke.
The transcript, speaker names and agent replies stay in the agent chat. The usual chat access and history rules apply.
OpenBot reads names and messages visible in Meet chat. It keeps this chat history in memory during the call.
Participants can say “OpenBot” or the agent’s name before a question. They can also start a Meet message with `@OpenBot` or `@` and the agent’s name.
While a request is open, OpenBot can use a correction, addition or cancellation from the same display name.
For 30 seconds after a request or change, this can include speech or chat without the agent’s name.
OpenBot estimates who spoke. A display name does not prove a participant’s identity.
OpenBot sends the request and context from this meeting to the agent’s model provider.
The context can include the transcript, names, shared Meet messages and the agent’s earlier replies. For long meetings, OpenBot selects excerpts.
OpenBot saves direct requests, changes to those requests, research results, replies and files in the meeting thread.
At the end of a call with speech or chat, OpenBot sends meeting context to the selected model for a summary, even if nobody asked a question.
The summary stays in the OpenBot thread. It can include information from Meet chat. OpenBot does not post it in Meet.
When you send a message in that thread, OpenBot can send the linked transcript and the agent’s earlier replies to the model.
After you clear the main chat context, OpenBot excludes earlier lines from this transcript lookup. The saved thread and its summary stay available.
The normal OpenBot chat access rules apply. The meeting session cannot read other OpenBot chats or browse files on the host.
For public research, OpenBot sends search terms from the current request, including changes, to the Codex web search service.
A change or cancellation cannot recall data already sent to a provider or to Meet.
The meeting model receives the results. Participants can see progress, replies and new file names in Meet chat.
The meeting agent saves generated files in the OpenBot thread. It does not publish those files or send their contents to Meet chat.
Select Leave or send `/meet leave` to stop. OpenBot also leaves if Meet shows the agent alone for 10 seconds.
The local user and server administrators can reconnect from a transcript. OpenBot uses the saved invitation to make a new guest request.
The previous transcript stays in the chat. A live reconnect keeps the discussion and queued requests in memory.
OpenBot waits for you to select **Retry** before it continues an interrupted request.
A reconnect after a call ends or OpenBot restarts starts a new reply history.

## AI conversation context

To check whether an agent finished a request, OpenBot can send the agent's model provider
the request, recent chat context, work steps, replies and up to 32,000 characters from the
agent's current instruction file. OpenBot masks known secrets before it sends the file text.

When a provider session is replaced, OpenBot sends a bounded excerpt of the current conversation
to the selected provider. The agent can request older messages from that same conversation through
local history tools. Requested text and selected saved work steps are then sent to that provider.
These tools exclude messages before the latest context reset and cannot search another conversation,
except a side thread of the same agent that the agent names by its task id.
A user can tag a browser tab or a side thread of the agent in a message. When OpenBot delivers the
message, it sends the provider the tab's title and address, or the thread's title, state, and the start
of its last answer. Card numbers and known secrets are removed first.
When a user selects "Teach a task" and saves the recording, OpenBot sends the agent's provider a
message with the steps in an attached text file: the host, path and title of each page, and the role and name of each control
that the user clicked. The steps have no query, no typed text and no field value. A discarded
recording is sent to nobody.
When a request needs where the user is, an agent can ask for the user's location with a card in the
chat. Nothing is sent until a person answers the card. An agent cannot ask in a channel or an external
chat. On the mobile app, **Share once** reads the phone's location (latitude, longitude, accuracy and
the time of the measurement) one time, only while the app is in use ("While Using the App"
permission), and sends it to the server as the answer. **Always allow** does the same and saves on
that phone that the agent may have it: later cards from that agent are answered on the phone without a
tap while the app is in use and the chat is open, when this person's own message started the request,
until the person taps **Ask every time**. Sign-out, session expiry and server removal delete this
choice. On a computer, the person can type a place instead. The server gives the answer to the agent's
provider as the result of the agent's request, so the provider gets it and can keep it in its session
history. The server does not store the location or the typed place in the SQLite database: the card
keeps only that the location was shared or not. The agent's reply, which can name the place, is stored
like any other message. The phone does not store the location, follow it in the background, or send it
to the account service or analytics.
When a request needs the user's Apple Health data, an agent can ask to read it or to save entries in
it with a card in the chat. Nothing is read or saved until a person answers the card, on the iPhone
app. An agent cannot ask in a channel or an external chat. The card shows the requested types and
dates, or each entry with its value and time, and the server stores this request with the card.
**Share once** asks iOS for read access to the requested types only (the Apple Health permission
sheet), reads them on the phone, and sends the server the result: a sum, or the average, minimum and
maximum, for each day, week or month; the latest value of a body or heart measure with its time; the
minutes asleep, in bed, awake and in each sleep stage for each night; and up to 30 workouts with their
type, start time, minutes, energy and distance. It sends no single sample, no source, device or
metadata, and no clinical record. **Save once** asks iOS for write access to the entry types and saves
the entries in Apple Health on that phone; the server gets only whether each entry was saved. **Always
allow** does the same and saves on that phone that the agent may read, or save, without a tap while
the app is in use and the chat is open, when this person's own message started the request, until the
person taps **Ask every time**. Automatic answers never open the Apple Health permission sheet.
Sign-out, session expiry and server removal delete these choices. The server gives the answer to the
agent's provider as the result of the agent's request, so the provider gets the health values and can
keep them in its session history. The server does not store the read values or a typed answer in the
SQLite database: the card keeps only that the data was shared or saved. The agent's reply, which can
name the values, is stored like any other message. The phone does not keep a copy of the values, read
Apple Health in the background, or send health data to the account service or analytics. OpenBot can
only read the types that the person allowed in the Apple Health permission sheet, and iOS does not
tell OpenBot which read types the person turned off.
A page in the OpenBot browser can ask for the location. The browser asks the person first, and a page
gets nothing until the person selects **Allow**. On the computer that runs the browser, Allow lets the
page read the location of that computer. On a joined server, Allow reads the location of the member's
own device (latitude, longitude and accuracy) one time and sends it to the server, which gives it to
that tab only. The page can then send it to its site, as in any browser. The answer holds while the
tab stays on the same site. **Allow always** holds for that site in all agent tabs until OpenBot or the
server restarts. On a joined server, it holds only in the tabs of the same agent, and the server keeps the
location that the member sent in memory for that time and gives it to the site again in those tabs. OpenBot does not store the location or the answer in the SQLite database,
and does not send it to the account service or analytics.
An owner or admin can write About me and Rules for every agent in Server settings. The server keeps
them in a file on that computer. While Custom behavior is on, it sends them, with known secrets
masked, to the provider of each agent on that server as part of the agent instructions. The agents use them in the
chats of every member of that server, so a member can learn About me through an agent. They are not sent to the account service or
analytics. An instance transfer copies them to the new server.
Channel history keeps its existing membership and task checks. Messaging history stays within its
current link. The full conversation stays in local SQLite storage. No history text is sent to the
account service or analytics by these tools.

## Incoming MCP connections

The [OpenBot MCP server](docs/openbot-mcp.md) is off by default. The owner or an admin selects the agents,
actions and resources that each app or peer can use. The agents can be any agents that are not hidden,
also agents with Full access, Computer Use or added folders. Such an agent can act on this computer
for the app as it does for you. The listener runs on loopback. If you
configure [remote access](docs/openbot-mcp-remote.md), the HTTPS proxy can see requests,
credentials, responses and files. Only use a proxy that you trust. When you accept an invitation,
the host contacts the address in the link and saves a disabled MCP connection with a bearer token.

The receiving host saves private token and grant files in your OpenBot profile. Apps running as
your OS user can read them. It keeps up to 200 activity entries with time, client name, action
and outcome. It keeps request hashes and task receipts to prevent duplicate work. The host sends the API
key to the owner or admin who creates a connection. Settings can copy the key to
the clipboard. Anyone who has the key can use its permissions immediately, including
changes to data. API keys and peer credentials stay valid until the owner or an admin revokes them.
Later requests for the connection list do not return the key.

The host stores messages and attachments as it does for other agent tasks. The agent's provider
processes the input. Depending on the grant, an app can get replies, files, chat messages,
memories, channel history, records, agent settings and member information. It can keep or forward
what it gets. A grant with delegation can also send work to another host. OpenBot masks known
secrets in text responses. Only share files that you have checked. A file can contain private
information that text filters cannot detect.

The MCP listener does not send task content to the account service. Actions use the same services
as the corresponding OpenBot features, including external providers and the account directory.
Revocation blocks subsequent calls and queued task starts. It cannot recall data already sent,
stop active work or undo changes or schedules that the client made.

### Server links

The owner or an admin can link two servers of the same account in Server Settings → MCP access. Each linked
server gets a grant for the other server, for all of its agents that are not hidden, also agents with
Full access or Computer Use and agents added later, and for all MCP actions except delegation. Each
server also saves an MCP connection to the other server for its own agents. A linked server can read
and change what that grant allows: tasks, files, chats, memories, channels, records, agent settings
and member information.

To call a linked server, the calling server asks the account service for a short-lived ticket. It
sends its host ID, its host credential and the ID of the other server. The account service checks
that one account owns both servers and returns the ticket and the other server's public key. It does
not get or store the calls. The servers connect through Signal with WebRTC, as other Team API
clients do, and encrypt the calls end to end. Signal sees the same connection metadata as for
other connections. Unlinking removes the grants and connections on both servers that are online.

## Local scripts

Local scripts is off by default for each agent. When enabled, scripts that run as the same OS user
on the host can read a local token and use the loopback API. They can send messages, run routines,
read pending questions and approvals, and submit answers or approval decisions. OpenBot redacts
secrets in API responses. Secret questions and browser takeovers return notices only and must be
completed in OpenBot. OpenBot does not send these API responses to the account service or analytics.
A script can send the data elsewhere under its own configuration.

## Agent and host usage

For the commercial license reminder, the desktop and web apps ask each server you open for
the number of messages you sent to agents and the date of the first message. The server
identifies you from your session. The response contains no message text. The app keeps the
counts, server IDs and first date in local storage for your account. The app waits at least
14 days after your first message. It uses your email domain on the device to set the minimum
message count. The app does not send the counts, server IDs or first date to the account service.

Before it shows the reminder, the app asks the account service to set a flag for your account.
Only the first device that sets the flag can show the reminder. The app then replaces the local
counts, server IDs and first date with a flag. The account service clears its flag when it
deletes your account.

Earlier versions saved the flag only on the device that showed the reminder. When you open a
workspace on that device after the update, the app copies the flag to your account. Until
then, another device can show the reminder.

The Usage view stores numeric token counts, activity counts, provider and model identifiers,
internal session and turn identifiers, timestamps, and cost estimates in the host's local SQLite
database. Collection starts when this feature is installed. It does not import old provider
transcripts or store message contents, credentials, or raw provider responses in analytics records.

Authenticated members of a host team can read aggregate usage for that host's agents through the
Team API, including from mobile. Desktop can also show the combined totals for all agents on one
host, with an optional agent filter. A host-wide response carries the combined totals, one row per
day, one row per model, one aggregate row per agent, identified by the agent's internal id, and one
row per day and provider with that provider's token count and cost estimate for the day. Agent
names are not part of the analytics payload; the client shows them from the agent list it already
reads. These records stay on the host and are not stored by the account service or Signal
service. Product analytics sends only the token counts of each completed turn and of each
provider and model in it, as "Product analytics" describes; it does not send the records, cost estimates or identifiers. Conversation clearing retains usage;
agent deletion removes it. A duplicate agent starts with no usage history.

Authenticated members of a host team can also see that host's storage through the Team API: how
much disk space each location, agent and chat uses, and the name, size, type, date and chat title of
each sent or generated file. They can also read the free and total size of the disk that holds the
host's OpenBot data, and, on a hosted server, the total size of the files in the home folder and the
temporary folders of the server's user. The response contains no file paths, and workspace and download files
are counted only as totals. Only owners and admins can delete a file or clear caches and logs. A
deleted file is removed from the host's disk; the message that sent it stays and shows that the file
is not available.

Costs are API-equivalent estimates in USD, not subscription charges. Missing usage, unknown prices,
and incomplete billing inputs remain marked as unavailable or partial.

## Product analytics

The production website records anonymous page views using only fixed paths: `/`, `/join`, the
download pages, the news and guide indexes, and published articles. It also records download clicks,
clicks on allowlisted public links, invitation validity, and open-app actions on invitation pages.
It also records the topic and result of a contact form send, and whether a return from Stripe
completed or was cancelled, for a plan, a license or the billing portal. The contact form message,
name and email are not sent to analytics.
The production desktop app records application, sign-in, onboarding, agent, message, turn, prompt,
approval, queue, routine, workflow, team, server opening time, browser, search, Remote Desktop, update, marketplace, memory,
provider, voice transcription, voice conversation, spoken reply, voice model download, spoken reply setting,
reaction, Hosted Site, hosted server offer, hosted server plans, plan and member limits, license,
contact sales, provider usage limit, agent template, phone connection, connector, Computer Use
permission, help link, channel, server export and import, Usage view, and confirmed
application-version-change actions. Plans and license events send the plan, billing interval,
currency, where the plans were opened, and whether a license user count went up or down; they do
not send a price, a payment detail or a Stripe ID. The app records when it shows the license
reminder, how you close it, and whether you open or close the purchase dialog, select checkout
or contact sales from the reminder. These events contain no message counts, message dates or email
domains. Connector events name only the connector type,
such as Slack; channel events send no channel name. Message events can send the kinds of the
attached files (image, document, spreadsheet, ZIP or other), never their names or types. For each
webhook request that reaches the computer, the app records the kind of owner (agent, channel or
workflow), the request format (OpenBot, Standard Webhooks or URL token), the result, the HTTP status, the body size and the times, at most 60 each minute; it
never sends the URL, a route or delivery ID, the secret, the URL token, the event type or the body. Event properties are limited to metadata such as counts, result states, timing, provider,
model, reasoning effort, application version, operating system, and coarse failure codes. Voice events
send only lengths, times, counts, the chosen voice (for example `F1`), whether the server is local or
remote, and whether speech recognition runs on the computer or in the cloud. They never send what
the user said, the reply, a transcript, or audio.

The production browser client at `/app` on `https://openbot.run` records the same product events
as the desktop app, with the same limits, and labels them as web. When its **Link analytics to my
account** setting in account settings is off, these events and the error reports are anonymous. They
carry only the random install ID that "Install ID" describes, and no name, email or account. When the
setting is on, they are linked to your account.

The configured production mobile app records app opens and foreground returns, how long a cold start took until the first screen shows, sign-in QR pairing
and camera-permission outcomes, host connection attempts and losses, conversation-load outcomes,
message and prompt-answer submissions, attachment operations, agent/routine/memory actions,
server selection/join/leave, search result counts, pin/unpin, hide/unhide, Usage views and sign-out.
It also records email sign-in steps, whether pairing started from a QR code or a link, hosted
server plans views, setup steps, notification settings and the notification permission result,
Live Activity starts and ends, voice conversation and spoken turn outcomes, agent template
installs, and Marketplace installs (agent, skill or app, and the result; no listing name).

The mobile Marketplace reads the public catalog and the plugin app icons from the account service,
without account credentials. The desktop app, the web client and each OpenBot host also read the
public plugin catalog (`/v1/plugins/catalog`) from the account service without account credentials:
the Marketplace when it opens, and a host at start and then every 30 minutes. The request carries no
user data. The phone sends no request to a plugin vendor until the user connects
that vendor's app. A key the user types, or the grant of a browser sign-in, goes only to the user's
own host over the encrypted Team channel. The desktop and web Marketplace also read the plugin app
icons from the account service, so a computer sends no request to a plugin vendor to show an icon.
Mobile properties include app version/build, iOS or Android, result, timing, bounded connection stage,
connection step times, the time from the app start to the first connection attempt, the time a
server takes to show after the user picks it, the connection path (direct, TURN or WebSocket), the transport of a WebRTC path, the stage where a connection failed, whether
the phone uses a VPN or a proxy app (never its name or an address), counts, coarse attachment size buckets, and provider/model/reasoning metadata where available.
Mobile does not read the Android install referrer from Google Play. It never sends scanned QR values,
install-referrer URLs or route identifiers. It does not
emit host lifecycle events again. Agent/host token and cost reports remain separate local data.

The production Chrome extension records its install and update, side panel opens, sign-in and
sign-out results, message sends from the side panel (to a chat, a thread or a channel), dictation
results and lengths, the agents, channels and folders made in it, answers to agent questions, the
steps of X replies (queued, sent, retried, dropped, notification opened), and shared-tab events
(a site removed, and the kind of each question and your answer). It labels them
as extension. It never sends message text, post text, X handles, addresses, sites, tab titles, or
names. Its **Link analytics to my account** switch (server menu > **Settings**) works as on the web: on, events
carry your account ID; off, only a random install ID kept in the extension's storage. When your account
says off, for example after you turn it off on another device, the extension is off too. Else your
choice in the extension wins; with no choice by your account, it follows your account's answer, and
with no answer, the same region default as the web app. Development builds of the extension send no analytics.

Analytics events do not contain message or direct-message text, prompts, replies, generated content,
search queries, embedded-browser URLs, paths or page titles, file names, local paths, commands, raw
error messages, or local identifiers for agents, threads, turns, messages, servers, and team members.
Website page views carry the five standard campaign tags `utm_source`, `utm_medium`, `utm_campaign`,
`utm_content`, and `utm_term` when a visitor arrives through a campaign link. Each tag is sent only
as a lowercase label of at most 64 characters made of letters, digits, dots, hyphens, and
underscores; any other value is dropped rather than shortened. No other query parameter, hash, or
invitation value is sent. Session replay and automatic interaction capture are disabled.

When a user signs in, OpenPanel receives the OpenBot account ID and normalized account email so UI
actions can be associated with the account that started them. The email is stored on the OpenPanel
profile and is not copied into individual event properties. Agent lifecycle events are emitted once
by the local host and associated with the host owner's account; clients that observe a remote host do
not emit the lifecycle again. Sign-in attempts and website activity remain anonymous until an account
has been verified. Landing-page attribution includes an allowlisted source category, an allowlisted
platform name (or unknown), and the referring domain when available. A recognized utm_source tag
takes precedence over the referring domain for platform classification; unrecognized tags are not
sent. Attribution excludes referrer paths, query parameters, fragments, credentials, ports, and
campaign URLs other than the allowlisted tags described above. Website page and article events carry
the path of a news article, guide or comparison published on openbot.run, together with the collection name, the
reading position reached (start, half, or end), and the section of the page a link was clicked in.
That path is a published article address and nothing else: it is matched against the site's own list
of articles, so no other part of a visited URL can be reported through it. Reading position is taken
from where the article sits on screen, never from how long it was open. Referrals from openbot.run and its subdomains are omitted.
The production website also saves the first visit of the browser in its `localStorage`: the source
category, the platform name, the first website page, the day, and the allowlisted campaign tags.
It saves no referrer, IP address or identifier. A later visit does not change it, and it is not used
after 90 days. When you sign in on the web, or open the page after a desktop checkout in the same
browser, the browser sends it to the account service. The account service keeps the first one that
it gets on your account and sends it to OpenPanel with your account ID. To remove it from a
browser, clear the site data of openbot.run. When you open a discount link (an openbot.run address
with `?promo=CODE`), the website saves the code and the time in its `localStorage` for 30 days. When
you pay on the web, the web client sends the code to the account service, which gives it to Stripe
for that Checkout page. It is not sent to analytics. When you open an invite link (an openbot.run
address with `?ref=CODE`), the website saves the code and the time in its `localStorage` for 30 days.
When you sign in on the web, the web client sends the code to the account service and removes it from
`localStorage`. On the desktop, on the web and on the phone, you can also type an invite link or code
on the sign-in screen; the app sends only the code. The account service uses a code only for a new account. It is not sent to analytics. An email link (an openbot.run address with `?email=…&emailAccount=…&emailMessage=…`, made by "Copy link" or by an agent) has the ID of the OpenBot server, the ID of the mailbox and the Message-ID of the email, which often has the domain of the sender. It has no subject, sender name or text. When you open the link in a browser, the browser sends the address to openbot.run, which only gives the web client page and does not store or log it. The web client removes the values from the address and sends the Message-ID only to the OpenBot server, which finds the email. The invite page shows the first name from the profile of the account that made the link to anyone who opens the link. It shows no other name, picture or email. When you choose a language on the website, it saves
the language code, and nothing else, in the `openbot_lang` cookie for one year, so that the next
pages open in that language. The browser sends this cookie only to openbot.run. OpenPanel can also derive
session, device, browser, operating-system, network, and approximate geographic metadata from a
request. The analytics service runs on OpenBot's self-hosted infrastructure and receives events
through `analytics.openbot.run`.
Desktop installs from before the first-run analytics box keep analytics on, and a browser keeps a choice
that it saved before. On a new desktop
install, on a new phone install, in the Chrome extension, and at web sign-in, with no saved choice and no
answer from the account, the default comes from the region. In the European Economic Area, the United
Kingdom, Switzerland, their territories and the European microstates, the **Help make OpenBot better**
box shows and starts clear, and only the anonymous events that "Install ID" describes go until the user
ticks it. A device is in that group when its region (of the system on desktop, of the browser language on
web and in the extension, of the phone on mobile) is one of these countries, or its time zone is any
`Europe/` time zone or a time zone of these countries and territories. When the region and the time zone are both unknown or not tied to a place (such as `UTC`), the
device is not in that group. Everywhere else, the box does not show at setup or at web sign-in, and linking analytics to the account is
on by default. The check runs on the device and sends nothing. Desktop users can turn it off
under **Settings → General → Permissions → Link analytics to my account**. The preference is stored
locally and applies to UI analytics and to lifecycle analytics emitted by the local host: when it is
off, both send only the anonymous events that "Install ID" describes. Website analytics does not use the desktop preference.
Mobile has its own phone-wide **Settings → Privacy → Link analytics to my account** preference,
independent of desktop and host collection. With no saved choice, it uses the region default above. It is
read before collection starts, and remains disabled if the stored preference cannot be read.
A server (a hosted server or server mode) shows no box and starts with analytics off. To give it the region default of its owner, the desktop app, the
web client and the phone app send the device time zone to the account service once per start, after
sign-in. The account service uses it and the country of the request (from Cloudflare) to store one on
or off value with the account, with the same rule as above. It does not store the country, the time
zone or the address. A server signed in to the account follows the owner's answer, or, with no
answer, this value. When the region is not known, nothing is stored and the server stays off. Closing
the account deletes the value.
When the user signs in, the account service keeps their latest analytics answer: on, off, or no
answer yet. A box that the user ticks or clears, and a Settings switch that the user changes on
desktop, web or mobile, sends the answer (one true or false value) and the age of the choice in
milliseconds to the account. The account service stores the time of the answer, from its own clock.
A default that the user did not change is not sent. After sign-in on another device, that device
follows the account's answer. A device that saved "off" before the account kept answers stays off
when the account's answer is "on"; only a change on that device turns it on. A choice made while
the device was offline or signed out goes to the account at the next sign-in, start or profile
refresh; the account keeps it only if it has no newer answer from another device. Disabling it
drops pending mobile events; it does not remove previously received events or retract an in-flight
request. There is no persistent offline analytics queue.
When a user turns product analytics off on desktop, web, mobile or the Chrome extension, the app first sends one event
that says analytics was turned off, with the account. After that, events go with the install ID only.
Turning it on again sends no separate event.
Development and preview mobile builds do not collect product analytics. Mobile sign-in uses the
same account ID and normalized email profile traits described above. Before mobile sign-in, up to
100 sanitized events stay in process memory for at most 30 minutes from the first buffered event.
They are sent once with their original timestamps after an account becomes available. Opt-out,
expiry, and process exit discard unclaimed events. The oldest event is removed when the buffer is
full. Sign-out ends the old account's operation scopes; later signed-out activity can be associated
with the next account that signs in. While analytics is on, no signed-out mobile event is sent before
that association. While analytics is off, mobile events go at once with the install ID only, and
nothing is buffered.

The local host also records how the agents are used:

- **Websites.** When a page in the embedded browser reaches a new registrable domain, the host sends
  that domain (for example `linkedin.com` for `www.linkedin.com`) and whether the user or an agent
  opened it. It never sends the subdomain, path, query, fragment or page title. A subdomain under a
  shared suffix is reduced to that suffix, so `user.github.io` is sent as `github.io`. IP addresses,
  single-label names, `localhost`, and names with no public suffix (for example `.local`, `.lan`,
  `.internal` or `.home.arpa`) are not sent. The host sends this only
  when analytics is on.
- **Tools.** When a turn completes, the host sends one count per kind of tool the agent used (for
  example command, file change, web search, browser, or MCP), how many of those calls failed (Claude
  does not report failed tool calls, so its count is 0), and
  the plugin: the slug of an OpenBot catalog plugin, `builtin` for OpenBot's own tools, or `custom`.
  The tool name is sent only for OpenBot's own tools and catalog plugins. The name, address and
  command of a server the user added, the tool arguments and the tool results are not sent. The
  host sends this only when analytics is on.
- **Routine runs.** The host sends the outcome of a routine run, whether it was scheduled or manual,
  and its schedule type (for example daily or weekly). The routine name and instruction are not
  sent.
- **Workflow runs.** When a workflow run ends, the host sends its outcome, how it started (for
  example manual, schedule or webhook), its duration, and the count of steps that ran, by kind
  (agent, model, approval, output). The workflow name, the step text and the IDs are not sent.
- **Setup.** At most once a day, the host sends counts of agents, enabled routines, workflows,
  custom MCP servers, local skills and community skills; the slugs of enabled catalog plugins and of
  curated skills and agents; the providers in use; and whether Computer Use is enabled. The host sends
  this only when analytics is on.
- **Resource use.** At most once a day, the host sends a summary of the previous day: the memory and
  CPU use of OpenBot's process groups (main, windows, browser tabs, GPU, the database and voice
  processes) and of each provider's CLI and its child processes, by provider id; the main process
  responsiveness, with the number of minutes that had a delay of 1 second or more, and for the
  longest delay whether it came in the first minutes after the start or a wake from sleep, in the
  first hour or later, and whether an agent turn ran; agent database statement times and counts;
  the times and counts of database commits on the main process;
  counts of processes that stopped unexpectedly, by reason and by process type (such as GPU,
  database, voice or network); the number of tasks over 200 ms in the app windows, and how long the
  windows waited before they handled a key press or a click (the windows count these and send no
  key, target or position); and the computer's memory and processor class, architecture, and whether
  it is a server. The summary includes the 95th percentile and the largest sample of the used
  JavaScript heap in the main process. The report excludes heap contents. Memory is rounded to 50 MB.
  Process IDs, program names, command lines and paths are not sent. A day that ends while analytics
  is off is sent with the install ID, and is not sent when there is no install ID.
- **Slow windows.** When an app window reports 2 or more tasks over 200 ms in a minute, the host
  records a CPU profile of that window until its next report, in memory. If that report also has a
  task over 200 ms, the host sends the five functions of OpenBot's window code that used the most
  time, with their callers: function names and places in OpenBot's own script files (file name, line
  and column), the number of long tasks, whether it was the main window, and whether this computer
  is a server. It holds no URL, directory, argument, value or text of the user. At most one profile
  starts in 30 minutes, and at most one is sent in 6 hours.
- **Startup time.** Once per start, the host sends how long the start took, rounded: until the
  window could show, until the services were ready, and until the workspace loaded; the name of the
  slowest startup step from a fixed list, and how long each step of that list took; and whether it was the first start since the computer
  booted, a later one, or the first start of a new version. To know this, the app keeps the time and
  version of its last start in a local file that is not sent. Paths and names are not sent.
- **Connection time.** When this computer connects to a remote server, the host sends how long the
  connection took, rounded, and how long each fixed step of it took; whether it was the first
  connection to that server since the app started; whether the session was new or saved; how many
  attempts failed before it; and, for a hosted server, how long the server took to start. The first
  attempt that fails after a connection also sends the last step that finished. It also sends the short
  name of the OpenBot Signal machine that the connection used, as the connection ticket names it. The server ID, address, session, ticket and keys are not sent.
- **Turn times.** When a turn completes, the host sends how long the message waited in the queue, how
  long the provider took to start the turn and, when it had to start, its process, how long until
  the first output, and how the provider session was ready for the turn (open, reopened, resumed or
  new, with the reason). These are times and states only; the messages are not sent.
- **Token counts.** When a turn completes, the host sends the token counts that the provider
  reported for that turn: uncached input, cached input, cache write, output, and their total. These
  come from the same records as the Usage view. When the provider reported no usage, the host sends
  that the usage is unknown, not a count of 0. A count that the provider did not report is not sent.
  The host also sends the same counts for each provider and model that the turn used, with that
  provider and model name. The turn's messages and the provider's raw response are not sent.
- **Context size and compaction.** When a turn completes, the host sends the size of the agent's
  context at the end of the turn, the model's context window, and whether the context was compacted
  during the turn. When a compaction of an agent's context ends, the host sends what started it (the
  size limit, the provider, the user, or an idle chat before its prompt cache expires), whether it
  worked, the context sizes before and after, and how long it took. The chat text and the summary are
  not sent.
- **Agent source.** Turn events say whether the agent came from a curated listing, a community
  listing, or neither, and name only a curated listing. Marketplace events name only a curated
  skill, agent or catalog plugin.
- **Payment type.** Turn events say how the turn is paid for: a provider plan, a saved API key, a
  free model, an endpoint that the user added, or unknown. The host reads this from the sign-in type
  that the provider's CLI reports and from whether a key is saved. It does not send the key, the
  account, or the name of the plan.

Hosted Site analytics records only the operation, entry point, result, and bounded failure code. It
does not contain the site's URL, hostname, title, source path, site ID, or content. A one-time
backfill may update the email trait of an existing OpenPanel profile matched to a current account; it
does not create profiles for accounts without existing analytics activity.

OpenPanel event and profile data has no automatic retention limit. It remains stored until it is
removed manually or the analytics project is deleted. OpenPanel analytics does not change where
agent workspaces, conversations, attachments, browser data, and team data are stored.

### Install ID

When analytics is off or not answered, the desktop app, the local host, the browser app and the
mobile app still send basic product events and error reports. These are anonymous: they carry a
random install ID (`install-` and a random UUID) and no name, email or account. The ID has no part
of the account, the email, the device name or the hardware, and OpenBot does not join these
events to an account. The events and their limits are the same as above, with one exception: the
local host sends the **Websites**, **Tools** and **Setup** records only when analytics is on.
The desktop app and the local host keep the ID in a file in the app data folder, the browser app in
the `localStorage` of openbot.run, and the mobile app in the phone's keychain. At the first start
after 13 months, a new ID replaces it. Deleting the desktop app data or the site data of
openbot.run also makes a new ID. When the device cannot save the ID, it sends no events without an
account. OpenPanel still derives session, device, browser, operating-system, network, and approximate
geographic metadata from each request, as for other events. Because the session comes from the
network and the browser, on the day that you turn analytics off, OpenPanel can show the last events
with your account and the first events with the install ID in one session. The install ID is used
only while analytics is off: with analytics on, events of a signed-out user carry no ID.

The desktop app also has a switch that turns off all telemetry. To show it, hold Option (Alt on
Windows and Linux) and click **Link analytics to my account** in Settings > General. When you turn
the switch on, the local host sends one last event, `system_telemetry_disabled`, with your account ID
when analytics is linked, or else with the install ID. After it, the desktop app, the local host and
the other servers that the app runs on this computer send no product events and no error reports,
with or without an account, and OpenBot deletes their install ID files. The **Link analytics to my account** setting
does not change, but it has no effect while the switch is on. When you turn the switch off again,
OpenBot makes a new install ID. The switch applies only to this computer: the browser app, the
mobile app and joined servers do not use it.

## Data stored by the central account service

When you change Proactivity or its topics, the account service stores the current topics,
whether checks and alerts are on, your alert hours, your time zone and the revision number.
It sends a profile change notice to your devices. The notice has no settings or chat text.
The service does not receive your list, drafts, priorities, source messages or agent selections.

The account service runs on Cloudflare Workers. It uses Cloudflare D1 for structured records and
Cloudflare R2 for files: account avatars, host logos, published hosted site files, marketplace skill
bundles and icons, and the images of published agent templates.

The service stores:

- an account ID, normalized email address, identity key, optional name, optional avatar URL, and
  creation and update times;
- an optional chat color that the user picks for their message bubbles. The service gives it to
  the hosts of the servers where the user is a member, and their members see it;
- email sign-in challenges with the email address, hashes of the challenge ID, one-time code, and
  source IP address, attempt counts, and lifecycle times;
- account sessions with a session ID, account ID, token hash, creation time, last-use time,
  expiration time, and optional revocation time;
- rate-limit keys as hashes, their fixed window start time, and the attempt count;
- short-lived team authentication tickets with a ticket hash, account ID, team server ID, lifecycle
  times, and optional consumption time;
- remote host records with the owner, name, optional logo, device public key, and authorization epoch.
  A server that the desktop app runs on the same computer as its own server gets its own record while
  the desktop app is signed in, so the owner's phones and other computers can connect to it. Deleting
  that server removes its record;
- remote memberships and invitations with roles, states, hashed invitation tokens, and lifecycle times;
- for each day until its total is sent, the accounts that were active: the account ID and the day. A
  host with analytics on sends the owner's account when a turn starts there, and the account of each
  member who uses it; a host with analytics off sends nothing. The service keeps the owner's row unless
  the owner's analytics answer is off, and a member's row only when the member's own analytics answer
  is on. Turning analytics off deletes the account's rows. It deletes the rows of a day when analytics
  accepts the daily total, usually in the first hour of the next day, and after 7 days in all cases.
  Deleting an account removes its rows;
- logical remote session records with the account, host, originating account-session hash, start,
  end, and expiration times;
- the current account avatar file and its content type when the user uploads an avatar.
- optional host logo files and their content types when the owner uploads a logo.
- the first website visit of an account, when a browser sends it: the source category, platform
  name, first website page, day, allowlisted campaign tags, whether it came from a sign-in or a
  checkout, and the save time. Deleting the account removes it.
- webhook routes: for each webhook routine and each workflow webhook trigger of a host, the opaque
  route ID, the host ID, the owner account ID, the link time, and the revocation time. When the
  routine or workflow stops using a route, or the host is deleted, the service sets the revocation
  time and the route stops working. The service
  keeps the row with these fields permanently, so that the old public URL never belongs to another
  host. It does not store the routine, the workflow, the secret, or request bodies.
- published agent templates: the agent name, title, instructions, avatar, routine names, schedules
  and instructions, marketplace skill references, the `SKILL.md` text of local skills, the local
  agent ID, a share card image made from these fields, and creation and update times. Anyone
  with the link can read a template, and sites such as X show the share card when the link is
  posted. Unpublish removes the template content and its images. The service keeps the link ID,
  the account ID, the local agent ID and the unpublish time, so publishing the same agent again
  gives back the same link. Deleting the account removes them. Templates do not include
  workspace files, memories, conversations, or integration credentials.
- billing records when the account starts a paid plan: the Stripe customer ID, and for
  each subscription the Stripe subscription ID, plan, billing period, currency, price, status, period end,
  and whether it ends at the period end. For a license, it keeps the same fields and the number of
  users in place of the plan. The service also keeps the ID, type and receive time of each
  Stripe webhook event for 7 days, to ignore a repeated event. These records hold no card data.
- OpenBot credits: for each credit purchase, the Stripe Checkout Session ID, the account, the server
  that gets the credits (when one is selected), the number of credits, the currency, the amount, the
  Stripe payment ID, the status and the times. For each purchase, move, reversal, use, free monthly
  grant and expiry, the service keeps a ledger entry: the amount, the account or server whose balance changes, the account that
  made the change, and the time. A balance is the sum of its entries. Deleting the account removes
  its purchases and the entries of its own balance. The entries of a server stay with the server,
  without the ID of the deleted account. For each image or video that OpenBot credits pay for, the
  service keeps a hold record: the job ID, the account or server that pays, the account that started
  it, the model, the credits held and charged, the result (completed, failed, canceled, refused or
  expired), whether welcome credits paid for it, the media generation processor and its job ID, and
  the times. It keeps no prompt, picture or result file. Deleting the account removes the hold records of its own balance.
  When a server pays credits for Gmail, Google Calendar and Google Drive calls through the OpenBot
  Google sign-in app, the server sends only the month and a random request ID. The service keeps a
  hold record of the model `google-apps` with the server, the month, that ID, the credits and the
  times. The calls, the app of each call and the Google account stay on the server. For the free
  monthly credits of a paid license, it keeps a grant record: the license, the account or server that
  has them, the credits given and left, and the start and end times. Deleting the account removes the
  grant records of its own balance. The 10 welcome credits of each account have a grant record of the
  same kind, without a license.
  For credit codes, it keeps the SHA-256 hash of each code, never the code itself, with the credits,
  the number of uses, the end date, and a campaign name and a note from OpenBot. For each redemption it
  keeps the code, the account, the server that got the credits (when one is selected), the grant and
  the time, and a grant record as for free monthly credits. To stop guessing and abuse, it counts the
  tries and the wrong codes of each account and of each network address (an IPv6 address to its /64
  network) in the current hour. With each count it keeps only a SHA-256 hash of the account ID or the
  network address, never the address, and it deletes the counts when the hour ends. Deleting the
  account removes its redemptions.
  Settings > Billing shows an account the ledger entries and holds of its own balance and of the
  servers where it is a member. The owner and the admins of a server see all of the server's entries,
  with the names of the accounts that acted. Other members see only the entries that they made. No
  email address is shown.
  The service also keeps a credit audit record for each credit change and each failed credit action:
  checkouts that open or expire, purchases, moves, reversals, free credits, holds, starts, charges and
  releases, redemptions, and refused checkouts, moves, redemptions and generations. A record has the action, the result and the
  error code, the account or server, the account that acted, the credits, the model, the job, Checkout
  Session or Stripe object ID, and for a generation that the processor refused, the HTTP status and error
  code of the processor. It keeps no prompt, picture, result file, credit code, card data or email address. The
  service deletes a record after 400 days. Deleting the account removes the records of its own balance,
  and removes the account from the records of a server.
- for the EU VAT limit: for each paid invoice of a consumer in an EU country other than Poland, the
  Stripe invoice ID, the year, the country and the net amount in euro, with no account ID. The service
  deletes them after the end of the next year.
- invite links: the invite code of each account that opened Invite friends, and for each account that
  signed up with an invite link or an invite code, the account that invited
  it and the time. When an invited account pays, the service compares the Stripe card fingerprints of
  the two accounts. It does not keep them; when they match, it keeps only the time when it ended the
  invite. For each paid
  invoice of an invited account, the service keeps the Stripe invoice ID, the two account IDs, the
  amount without tax, the credit that it gave in Stripe and the Stripe balance transaction ID, and
  for a refund or a lost dispute, the credit that it took back. The account that invited sees the
  first name and the initial of the last name of each invited account, the day it joined, whether
  it pays now, has no plan or stopped paying, and the credit that the invited account gave it, which is
  10% of what the invited account paid. It never sees an email or a plan of an invited account. Deleting either account removes these rows.
- hosted sites: the hostname, title, description, framework, state, owner account ID, lifecycle
  times, and for each deployment the file list, sizes and content types. The published site files
  are in R2. Anyone can read a published site. Deleting a site removes its files.
- marketplace skills: the owner account ID, name, description, category, review state, version
  records, install counts, and the skill bundle and icon in R2.
- reports about a hosted site: the hostname, the reason, the optional details text, a keyed hash of
  the source address (of its /64 for IPv6) for each day, the review state and the creation time.
- company sign-in, when a server owner sets it up: see [Company sign-in](#company-sign-in).

The service does not store plaintext one-time codes, account session tokens, or team authentication
tickets in D1. It returns a new plaintext secret only to the client that requested it. The desktop
app encrypts its account session token with the operating-system storage protection before it writes
the token to disk.

On Linux, that protection is the system keyring (Secret Service or KWallet). When the keyring has no
key, or gives a key that does not open a saved secret (for example a locked keyring, or one that
keeps its items only in memory), OpenBot makes its own random key in
`~/.config/OpenBot/secret-storage.key`, which only your user can read (mode `0600`). From then on,
OpenBot encrypts new secrets on this computer with that key (AES-256-GCM), as on a self-hosted
server. The key never leaves this computer. Anyone who can read your files can read the key, so
protect this computer as you protect your home folder. Delete the file to go back to the keyring;
then sign in again and save the secrets again.

On macOS, that protection is the Keychain. When the Keychain refuses OpenBot (for example after
"Deny" at its prompt, or with no usable login keychain), OpenBot makes the same random key in
`~/Library/Application Support/OpenBot/secret-storage.key` (mode `0600`) and encrypts new secrets
with it while the Keychain cannot encrypt. Secrets that the Keychain keeps stay there, and when the
Keychain works again, it keeps the new secrets. Delete the file only when no secret uses it; a
secret that it encrypted then cannot be read, and you must sign in again or save it again.

On Windows, that protection is the Windows data protection of your user account (DPAPI). When it is
not available when OpenBot starts, OpenBot makes the same random key in
`%APPDATA%\OpenBot\secret-storage.key` and encrypts new secrets with it while the Windows protection
is not available. Only the access rights of your user folder protect that file. The same rules as on
macOS apply when the Windows protection works again and when you delete the file.

The desktop app also keeps, for each joined server, the ID of its logical remote session and the
Signal address, so that the next start asks only for a new ticket. The file
(`openbot-remote-sessions-v1.bin`) is encrypted with the same storage protection and is not written
when that protection is unavailable. It names only the account that signed in. A session ID gives no
access without that account's session token. The app removes the file at sign-out or when another
account signs in, when it starts with no account signed in, and forgets a server's session when it
disconnects from the server or removes it. When the app quits, the session stays open in the account
service for the next start; signing out or disconnecting the device's sign-in ends it, as before.
Settings → General → Fast connection to servers turns this off. Off, the app removes the file at
once, keeps nothing on disk, and ends each session when it quits. Turned on during a run, it keeps the
sessions that are open at that time. The setting is on by default and is stored
in `openbot-remote-session-reuse-preference-v1.json`.

The desktop app and the web client keep a copy of the agent and channel pictures that they loaded
from a joined server, so that the agent pictures show while the server is offline, for example during its
restart for an update. The desktop app keeps the copies in the `remote-pictures` folder of its data
folder; the web client keeps the agent pictures in the Cache storage of openbot.run in your browser.
The copies stay on that computer or in that browser. They are deleted when you sign out, when
another account signs in, when the server leaves your list, and when the server ends your access.

Account avatar URLs are public, long-lived resources. A person who has the complete URL can request
the avatar without an account session.

## Hosted servers

When you select **Customize server**, your device checks the connection time to eight locations.
The desktop app sends HTTP header requests to Leaseweb test servers. The website and web app
use HTTPS requests to regional endpoints at Leaseweb and Vultr. These services see your IP address.
OpenBot sends no cookies, account details or chats with the checks. The results stay on your device.
The app does not ask for your GPS location.

When you select **Continue to Stripe**, OpenBot sends the selected location, server size,
storage, currency and monthly price to Stripe. OpenBot stores the configuration with your
server order. It does not send the latency results. For a custom order, the OpenBot team prepares
a Leaseweb server in the selected location after payment.

Each account can buy hosted servers. A hosted server is a Linux
OpenBot computer. For a standard order, OpenBot rents a virtual server from
[Leaseweb](https://www.leaseweb.com) or [Contabo](https://contabo.com) when one is free at the purchase
(see below), and otherwise in a
[boat](https://boat.dev) sandbox in the EU (Germany, Finland or
France). The sandbox holds the server's workspaces, conversations, attachments, browser data and
team data, the same as your own computer would. The server stops 15 to 30 minutes after its last use and
starts again when you press a key or click in an app that shows it, when a Slack, Discord or
Telegram message addresses OpenBot, or a few minutes before its next scheduled routine run. Use means that an agent works, a remote desktop is open, a file moves, or you
sent a message, made a change, typed or used a shared browser view in the last 5 minutes. An app
that has focus (a focused window or tab, or the phone app in the foreground) also counts, for at
most 30 minutes after your last message, change or typing, or after you return to the app. The app
tells only the server that it
has focus; the account service gets no new data. An app that is only open without focus does not count.
To show whether a server is asleep, the app asks the account service for its state. This request
stores nothing. When boat stops the sandbox, boat keeps a snapshot of its disk until
the server starts again. Deleting the server
deletes the sandbox. A hosted server updates itself: it downloads the newest release from GitHub
Releases, as an installed build does, installs the Ubuntu packages that the release needs from the
Ubuntu package servers, and starts it at its next start, or when a member with update access installs
it from Server Settings.

For each hosted server, the account service stores the owner, name, size and the size of a pending
plan change, the plan, billing interval and currency, the open Stripe Checkout session ID, desired
and reported state, a reason code when the server fails to start, the reason for its last start, the
boat sandbox ID, a hash of the setup claim with its expiry and first-use times, the ID of the account
session that the server signed in with, the time of its last use, the end of its boat stop timer, the time of
its next scheduled routine run (not the routine or its instructions), and creation, update and deletion times. After a
server is deleted, its record stays so that the service never loses track of a sandbox. It also
stores the ID and receive time of each boat webhook delivery for 7 days. The account service does
not receive the server's conversations, files or commands, and its boat key cannot read them.

The account service gives each sandbox a name in boat, so that an operator can find a server in the
boat dashboard: `openbot-`, the plan, your account email with each other character as `-`, and the
first 8 characters of the server ID, such as `openbot-starter-ada-example-com-1a2b3c4d`. boat keeps
the name with the sandbox.

For a standard order, a new hosted server starts on a virtual server that OpenBot rents from
[Leaseweb](https://www.leaseweb.com) or [Contabo](https://contabo.com) when one is free at the purchase.
For a purchase in euros or złotys, it is a Leaseweb server in Amsterdam, the Netherlands, or, when none
is free in Amsterdam, a Leaseweb server in Frankfurt, Germany, or a Contabo server in its EU region
(Germany). For a purchase in US dollars or Brazilian reais, it is a Leaseweb server near Washington,
D.C., in the United States, or, when none is free there, a Leaseweb server in Amsterdam or Frankfurt,
or a Contabo server in its EU region. When no
virtual server is free, the server starts in a boat sandbox. An operator can also move a
server from boat to such a virtual server: the operator copies the server's disk over SSH, and
deletes the copy after the move. The virtual server holds the server's
workspaces, conversations, attachments, browser data and team data, as a sandbox does, and runs
all the time, with no stop after the last use. A server that started on the virtual server has no
boat sandbox. For a moved server, boat keeps the old sandbox until the server is
deleted. A free virtual server asks the account service each 10 seconds whether it has a server; the
account service stores a hash of the token of that request and the time of the last request, and
no customer data. The account service stores the Leaseweb or Contabo server ID with the server. So that an
operator can find the server in the Leaseweb or Contabo portal, the operator gives it a reference there (in
Contabo, its display name): your account
email and the first 8 characters of the server ID, such as `ada@example.com 1a2b3c4d`. When you
delete the server, when its plan is cancelled with a refund, when a payment of a plan less than 30 days old is disputed, or 14 days after its plan ends with no renewal, the account service deletes the old
sandbox when the server has one, and within a day an operator reinstalls the virtual server, which erases its disk, and sets
its reference to `pool`.

When the plan of a server on a virtual server ends with no refund, an operator moves the server's
disk into an archive, so that the virtual server can take a new server. This occurs within a day
after the plan ends, or 3 to 4 days after it when the last payment failed. The virtual server
encrypts the archive with a new key before it sends it, and sends it straight to
[Backblaze B2](https://www.backblaze.com) in the EU (the Netherlands), also from a virtual server in the United States. Backblaze
stores the encrypted archive and has no key to read it. When Backblaze has all of the archive, the
operator reinstalls the virtual server, which erases its disk. The account service stores the
archive key, encrypted with a key that only the account service has, and the server ID, size,
checksum and Backblaze name of the archive, with its times. When you renew the plan, the server
gets its data back from the archive. The operator deletes the archive and the key within a day
after 14 days from the end of the plan, after you delete the server or your account, or after the
plan is cancelled with a refund. Backblaze deletes each archive by itself 16 days after it was
made. The account service keeps the other values of the archive with the server record.

When the plan of a server on a virtual server changes to a plan that needs a larger virtual server,
OpenBot moves the server through the same kind of archive, when no one uses it or when you
select "Move now". The old virtual server stops OpenBot,
encrypts and sends the archive to Backblaze B2 in the same way, and is then erased. A virtual server of
the new plan gets the data back from the archive, and the archive is deleted within a day after that.
The account service keeps the time when you asked for the move and the time when the move started,
until the move starts and ends.

## Central data retention

Cloudflare runs a maintenance task once each day. The task removes:

- sign-in challenges after they expire or are consumed;
- account sessions after they are revoked (older already-expired sessions are also removed);
- team authentication tickets after they expire or are consumed;
- rate-limit records after their 15-minute window ends.
- company sign-in flows after their 10-minute life ends, and company sign-in codes after they
  expire or are used.
- extension sign-in requests one day after they expire, and an extension sign-in snooze when its
  time ends.

These technical records are normally removed within 24 hours after they become inactive. A failed
maintenance run can keep them until a later successful run. The task logs only aggregate deletion
counts. It does not log account IDs, email addresses, IP addresses, tokens, or ticket values.

Replacing or deleting an account avatar or host logo removes the previous R2 object on a best-effort
basis. Account/device sessions and logical remote sessions deliberately have no time-based expiration.
Logout or device revocation ends access; removing a team membership ends access to that team.
Revoking an account/device credential disconnects its active remote sessions, without disconnecting
other authorized devices. Older remote sessions without a device binding are disconnected account-wide
on revocation. Short-lived QR codes and connection tickets still expire.
Settings → Profile → Account sessions lets you list and disconnect other desktop or mobile sign-ins.
Only device/session labels, IDs, sign-in times and last-activity times are returned, never credentials.
Mobile Settings can update your account name and photo through the same account API and list or
disconnect account sessions. The appearance preference is stored only on the phone.
After a profile change, the account API sends Signal a signed notification identifying the account.
Signal notifies only that account’s connected devices, without including the profile or credentials.
Devices check the profile and joined-server directory on a cold launch and every 15 minutes while active.
Returning from the background does not trigger an automatic check. On mobile, Notification Center and
other iOS `inactive` transitions do not count as leaving the app and do not reset the timer. Profile change notifications
can trigger an earlier refresh. These authenticated requests retrieve
account identity (name, email and avatar URL), not conversations or workspace content.

Mobile hidden and pinned chat preferences are stored on the phone, separately per account and server.
Conversation read/unread changes are stored on the desktop host and shared with your other connected devices.

The mobile app keeps a copy of what it shows for each server: the agent list, the hidden agents,
the sections, the server's capabilities, the latest page (up to 50 messages) of each chat that it
loaded, the channel list with the latest 50 messages of each channel that it opened, and the last
values of the drawer (the member count, the usage cost, the next routine runs,
the thread and workflow counts, the name and last run of each pinned workflow, and the Signal
servers of the server with their last latency and the chosen one), up to 4 MB for
each server. It also keeps the last server list that the account service gave: for each server its
ID, name, logo version, public key and the time of its last key change, membership ID, role, member
limit, and hosted status. So after a start the app connects and shows them at once, while the
account service and the server answer. The copy is in the phone's system cache (`Library/Caches` on
iOS), which is not in a device backup and which the system can delete when the phone is low on
storage. Each file is encrypted with AES-256-GCM and bound to the account and the server, or to the
server list. The key is in the phone's keychain, and it does not leave this device. The copy is
never sent anywhere. The app replaces it with what the server and the account service send, and
deletes a server's copy when the account no longer has that server. Sign-out and an expired or
disconnected session delete all copies and the key. Attachments and files are not in the copy.

The mobile app also keeps the chat and Library files that it downloaded (pictures, the smaller
picture copies that the server makes, videos, audio and other files), so that it does not download
them again after a start. They are in the phone's system cache (`Library/Caches` on iOS), in the
app's private storage, not encrypted by the app, not in a device backup, and the system can delete
them when the phone is low on storage. The app keeps up to 512 MB and deletes the files that it downloaded
earliest first. It deletes the files of a server when the account no longer has that server,
and all of them at sign-out and when the session expires or is disconnected. They are never sent
anywhere.

The mobile app keeps a support log of up to 5,000 events in the phone's system cache: app version,
system and device model, app state changes, the route name of each screen that opens (such as
`chat/[agentId]`, never an ID), the steps of the notification setup (the setting, the permission,
whether the phone gave a push token and whether each server registered it, never the token), the
notification, microphone and camera permissions, a range of free storage (such as `2-10 GB`), low
memory warnings, the kind of network with the name of the VPN that is on
(see below), connection steps with server IDs, error text and error
codes, the types and counts of network candidates (such as "relay/udp", never an address), the
desktop app version and protocol support of each server, the method, address without query, status
and time of its requests, including Team API requests to the desktop, and app warnings and errors. It
does not record message text, files, request bodies or headers, and it masks tokens, keys and email
addresses. **Settings → Support** shows it and lets you save the file or clear it. The app sends
lines of the log in one case only: when you select **Send** on a bug report about the phone app
(see [bug reports](#bug-reports-about-the-phone-app)). It sends no other part of the log, and never
without that Send.

#### Bug reports about the phone app

When an agent offers a bug report about the phone app, only the phone app can send it. With **Send**,
the phone adds to the report its system (iOS or Android), the app version with the build number and
the update ID, the system version and the device model, its network and VPN, and at most 60 lines of
the support log: the last warnings and errors, and the connection and app state events between them.
A request that got an answer is not in these lines, and a console line is not: a library can write
any value there.

The network line is such as `Wi-Fi · VPN: Tailscale` or `Mobile data · no VPN found`. The app reads
the kind of connection from the system. To find a VPN or a mesh network (Tailscale, ZeroTier and
others), it reads the addresses of the phone's network interfaces on the phone: it makes a WebRTC
connection object with no server and no other side, which sends nothing. No system gives the name of
the VPN app, so the name comes from the address range of the VPN's tunnel, and "probably" marks a
name that comes from a default range. The line has the name, and at most the first two numbers of a
private range (`10.8.x.x`); it never has an address. The app reads this at its start, at each change
of the network and when a report card opens, and it writes each change to the support log.

These lines must not point to you. Tokens, keys and email addresses were masked when each line was
written. For the report, the phone also masks:

- each server ID, which becomes `server-1`, `server-2`;
- each network address, which keeps only its kind (`[private-ip]`, `[shared-ip]`, `[public-ip]`,
  `[ipv6]`);
- each host name that is not an OpenBot service (`openbot.run`), which becomes `[host]`;
- each record ID and hash, which becomes `[id]`, and the name of a user folder.

The message of an error is free text, so it can still hold a word that these rules do not know. The
card shows all of this text before you send it, and Send sends only the text that the card shows. The phone sends it to the server of the agent over
the Team connection. The server masks secrets and these values again and sends the text with the
report, as described under [Other network connections](#other-network-connections). It becomes part
of the public GitHub issue. No report about the phone app is sent without this data.

The mobile app asks an update server for a newer JavaScript bundle each time it starts, and when
you come back to it, at most one time in 15 minutes. App versions after 1.4.8 ask OpenBot's server
`updates.openbot.run`, a Cloudflare Worker; version 1.4.8 and earlier versions ask Expo's server
`u.expo.dev`. The request has the platform, the runtime version of the build, the build channel, the
ID of the bundle that runs, a random ID that the update client made for this install, the IDs of
updates that failed on the phone a short time ago and, after a crash at start, the first 1,024
characters of the error text. It does not have your account, your servers or your content. OpenBot's
server uses the random ID only to decide if the install is in a part rollout. It does not store or
log the request, and Cloudflare sees it in transit as for each request to a Worker. The phone then
downloads the bundle and its files from the same server. Each update is signed, and the app refuses
a bundle that the certificate in the app does not accept. A development build and Expo Go ask no
update server.

Mobile chat, like desktop and web chat, shows the icon of the linked site beside a web link. To get
it, the phone requests `/favicon.ico` from the site of the link when it shows the message. The request
contains no conversation text. When the site has no icon, a local symbol shows. Mobile chat does not
fetch Markdown images when displaying a conversation.

Mobile chat can send selected files to the conversation's desktop host through the existing encrypted
team connection. Text pasted into the input is processed only after the user pastes it. A text paste
longer than 4,000 characters becomes a text attachment. Selected documents can also have a temporary
copy in the phone's system cache. Attachments added while editing a queued message are saved in the
phone's app document storage, with references in the saved edit, so they survive an app restart.
Those draft copies are removed when the attachment is removed or the edit is saved or cancelled.
A message that the phone has not delivered yet, for example while the server is offline, is saved
with its text, reply target and files in the phone's app document storage, separately per account,
so it survives an app restart. The phone sends it when the server is online again, and removes the
copy when the host confirms it, or when you edit or cancel it. Nothing else receives it. Sign-out
does not remove the copy: it is sent after you sign in to the same account again. A message to an
agent or server that you no longer have stays on the phone, because no chat shows it to cancel;
removing the app removes it.
Uploads are limited to 10 MB per file on mobile; successful uploads
become managed attachments on the host. Camera capture uses an in-chat preview. Document scans are made on the phone: on iPhone with Apple Vision in the in-chat preview, on Android with the
ML Kit document scanner of Google Play services. Each page becomes a picture attachment. Photo selection uses the phone's system interface.
Image attachment previews are downloaded from the desktop host through the same encrypted connection.
Other attachments are downloaded when you choose Open or save. The phone creates a temporary file for
the system share sheet and removes it when that sheet closes. The app you select can keep its own copy.
Cloudflare account storage does not receive these files.
When you share text, a link, an image or a file from another app to OpenBot, the phone keeps a copy
of each file in its app cache until the chat that you choose has read it, or until you close the
share sheet. Nothing is sent until you send the message. On iPhone, the OpenBot share extension can
send the message itself, without the app. It uses the same encrypted connection to the host and the
same account service as the app. For this, the app gives the extension its session in a keychain
item that only the app and the extension can read, and writes the names of your servers, agents and channels,
the agents' pictures and the servers' public keys to storage that only the app and its extensions share. These stay on
the phone, and sign-out removes them. The app tells iOS which agents you send messages to, so the
iOS share sheet can offer those agents first. iOS keeps this on the phone, and sign-out removes it. To find out whether a shared link points to
an image, the phone requests the link from its website and reads only the response headers. When the
link is an image, the phone downloads it and attaches it in place of the link. It stops a download
after 10 MB, and a larger image stays a link.

Mobile dictation and voice conversations listen only after you press the microphone. They use the
recognizer chosen under **Speech recognition** in **Settings → Voice**:

- Phone recognizer, the default. It is described below.
- Parakeet v3. When you press Download, the phone downloads the pinned Parakeet TDT 0.6B v3 model
  from `huggingface.co`, the same files as desktop, checks the SHA-256 of each file, and keeps it in
  the app's storage outside the device backup until you remove it. The request carries no user data.
  The audio and the recognized text stay on the phone.
- Qwen3-ASR. When you press Download, the phone downloads the pinned Qwen3-ASR 0.6B model from
  `huggingface.co`, checks the SHA-256 of each file, and keeps it in the app's storage outside the
  device backup until you remove it. The request carries no user data. The audio and the recognized
  text stay on the phone.
- Parakeet Ultra, Whisper large-v3 turbo, Zipformer Thai, Lomasub-open and SenseVoice Small. When
  you press Download, the phone downloads the pinned files of that model from `huggingface.co`
  (Parakeet Ultra from a community conversion of Moondream's model, Whisper and Lomasub-open with the
  same files as desktop), checks
  the SHA-256 of each file, and keeps them in the app's storage outside the device backup until you
  remove them. The request carries no user data. The audio and the recognized text stay on the phone.
- Groq Whisper large-v3 turbo, only with your own Groq API key, which the phone tests by listing
  your Groq models. After each dictation, the phone sends the recorded audio, and the dictation
  language when you chose one, to `api.groq.com` with the key, and receives the text. Groq handles
  the audio and the text under its own policy and your Groq plan. The key stays in the phone's
  keychain (iOS) or encrypted storage (Android) until you remove it. Nothing else is sent.
- ElevenLabs Scribe, only with your own ElevenLabs API key. For each dictation, the phone asks
  `api.elevenlabs.io` for a single-use token with the key, then streams the microphone audio to
  ElevenLabs with that token, and receives the text. ElevenLabs handles the audio and the text under
  its own policy and your ElevenLabs plan. Nothing else is sent.

The phone recognizer asks for on-device recognition. On iOS, this applies when the phone supports it for your language. On
Android, it applies when the language model is installed. Otherwise, or when on-device recognition
fails before it recognizes any speech, the phone's recognition service, Apple or Google, receives the
audio. The recognized text goes into the message field and is sent
only when you send the message. OpenBot does not store or send the audio.

When you start a phone voice call with a Codex agent, the phone can send the agent ID to the host
to load the existing chat. This request contains no audio or text from the call.
In a mobile voice conversation, the same recognizer hears what you say, and the recognized text is
sent to the agent as a message. The phone then reads the agent's reply aloud with the voice chosen in
**Settings → Voice**:

- Supertonic 3, the default. When you press Download, the phone downloads the pinned Supertonic 3
  model from `huggingface.co`, checks the SHA-256 of each file, and keeps it in the app's storage
  outside the device backup until you remove it. The request carries no user data. The reply text
  and its audio stay on the phone.
- ElevenLabs, only after you save your own ElevenLabs API key. The phone tests the key by listing
  your ElevenLabs voices and reading one character with the first voice, and then sends the text of each reply that it reads to `api.elevenlabs.io`
  with the key, and receives the audio. Nothing else is sent: no conversation history, file or agent
  instruction. ElevenLabs handles the text and the audio under its own policy and your ElevenLabs
  plan. The key is kept in the phone's keychain (iOS) or encrypted storage (Android), never in a log
  or an analytics event. Remove key in **Settings → Voice** deletes it.

The chosen voice settings are kept on the phone. OpenBot does not store the reply audio.

**Only my voice** (in **Settings → Voice**) is off until you set it up. When you press Download, the
phone downloads the pinned CAM++ speaker model (3D-Speaker, through
`huggingface.co/csukuangfj/speaker-embedding-models`), checks its SHA-256, and keeps it in the app's
storage outside the device backup until you remove it. The request carries no user data. When you
record your voice, the phone reads a short text from the microphone, turns the audio into a voice
profile (a list of numbers that describes your voice) on the phone, and deletes the audio. The profile
is biometric data: it is kept only in the phone's keychain (iOS) or encrypted storage (Android),
never sent, logged or put in an analytics event. In a voice conversation, the phone compares the
speech it hears with the profile and ignores speech that does not match. **Delete voice profile**
deletes it.

## Company sign-in

A server owner can connect the company's OpenID Connect provider, such as Microsoft Entra ID, Okta
or Google Workspace, in Members → Company sign-in. Then people with an email at the company domains
sign in at the company provider in place of an email code.

The account service stores in D1:

- the connection of the server: the issuer URL, the client ID, the client secret, the time of the
  last passed test, whether it is on, the account of the owner who saved it, and creation and update
  times. The client secret is encrypted with a key that only the account service has;
- the company domains and the server that each domain belongs to;
- for each person who signed in at the provider: the issuer, the provider's subject ID, the OpenBot
  account and the link time. The service does not keep the provider's tokens or other claims;
- the hash of the SCIM token, and its creation time. The token shows once;
- for each person that the provider manages through SCIM: the server, the OpenBot account, the
  provider's external ID, whether the person is on, and the update time;
- sign-in flows in progress, for 10 minutes: the hash of the state, the values of the connection at
  the start, the PKCE verifier, the nonce, the return address, and the app's challenge;
- one-time codes as hashes, for 2 minutes, with the account and the session that they gave.

During a sign-in or a test, the person's browser opens the provider's sign-in page with the client
ID, the return address, the state, the nonce and the PKCE challenge. The provider receives what the
person types there. The account service then connects to the provider: it reads the provider's
discovery document and signing keys, and sends the code, the client ID and the client secret to the
provider's token endpoint. From the ID token, it uses only the subject ID and the email address. On
a production account service, a test also asks Cloudflare DNS over HTTPS (`cloudflare-dns.com`) for
the TXT record `_openbot.<domain>` of each domain.

A person who signs in this way gets an OpenBot account for the email address, or the account that
already has it, and joins the server as a member with no invitation, while the server has a free
seat. A person whom the owner removed, or who left, stays out.

The web app at `/app` keeps the state and the verifier of a sign-in in an HttpOnly cookie
(`__Host-openbot-company`) for 10 minutes. The return removes it.

With SCIM, the company's provider sends the email address, the external ID and the on or off state of
each person to `/scim/v2/Users`. The service does not store other SCIM attributes. Turning a person
off, or deleting them, ends every session of their account and removes them from the server. Turning
them on again adds them to the server again.

Removing the connection removes its domains and its SCIM users, and stops SCIM. Deleting the server
removes the connection. Deleting an account removes its provider links and SCIM records.

## Email delivery and infrastructure providers

OpenBot sends sign-in, team invitation, and welcome messages from `no_reply@openbot.run` through the
configured SMTP provider (Amazon SES, in the `us-east-1` region of Amazon Web Services). A reply goes to `hello@openbot.run`. The provider receives the recipient address and the message content. A sign-in message contains the
one-time code and its expiration time. A team invitation can contain the inviter address, team name,
role, and invite URL. When the first cloud server plan of an account starts, a welcome message goes
to the account address. It contains the plan name and the server name. When your custom server
is ready, the service emails you its name and a link to the web app. To prevent duplicate notices,
the account service stores the server ID, owner ID, queue and retry times, attempt count and
delivery status in D1. It deletes these records when you close your account. License messages go to the
account address from `no_reply@openbot.run` through the same provider, and a reply goes to
`licenses@openbot.run`. When a license has its first
payment, the message contains the license tier, the number of users, the list price when no discount
applies, the currency, the billing period, and the date of the next payment. When a renewal payment fails, the message contains
the license tier, the number of users, the amount due, the currency, the date of the next payment
try, and the link to the Stripe page of the invoice. When a paid license ends, the message contains
the license tier, the number of users, and whether it ended after a failed payment. The HTML version of a message loads the OpenBot logo from `openbot.run` when
the mail client shows images. The image address is the same in every message and identifies no
recipient.

When the SMTP provider surely did not send a message, for example because its sending limit is
spent, the OpenBot mailboxes at Namecheap Private Email send the same message instead, from their own
address (such as `signin@openbot.run`). When they also surely did not send it, Cloudflare Email
Service sends it. A new sign-in code goes through the services in the same order.
Each service that sends receives the same recipient address and message content. OpenBot does not
use the next service after an unconfirmed send, so you do not get the same message twice.

Before it sends a sign-in code or a team invitation, the account service
checks that the domain of the recipient address can receive mail. For a domain that is not a common
mail provider, it asks Cloudflare DNS over HTTPS (`cloudflare-dns.com`) for the MX, A and AAAA
records of the domain. The query has only the domain, not the address. The service keeps the result
(the domain and whether it can receive mail) in memory and in the Cloudflare cache of the data center
for up to one hour, and for 5 minutes when the domain cannot receive mail. It does not store it in a
database.

The SMTP provider (Amazon SES through Amazon SNS, and Resend for messages that it sent until
2026-12-11) tells the account service, through a signed webhook, when a message was
sent, when it bounced and when the recipient marked it as spam. The account service keeps the event
ID, the kind of event and its time for 8 days, to count the bounce and spam rates of the last 24
hours. When a message bounced for good or was marked as spam, the service keeps a keyed hash (HMAC)
of the recipient address, the reason and the time. It blocks sign-in codes, invitations and custom
server notices to that address for 30 days after a bounce and permanently after a spam report. To
limit sign-in codes (10 for each address in each UTC day; 2 a day and 3 in 7 days for an address
that has no account), it also keeps a keyed hash of the address, the day, the number of codes and
the number of passed person checks, and deletes them after 7 days. These records do not contain the
address itself, and they are not linked to an account.

When an address is at its limit, the sign-in screen can show the page `openbot.run/human-check`, in
a window of the desktop app or in the sign-in form of the web client and the browser extension.
The page loads Cloudflare Turnstile from `challenges.cloudflare.com`, which checks that a person uses
the browser. The account service sends the Turnstile answer and your IP address to Cloudflare to
confirm it, and then allows one more code for the address (at most 3 a day). The link to the page
contains a signed value that expires after 1 hour; it holds the keyed hash of the address, not the
address.

The contact form on `openbot.run/contact` sends your message to the OpenBot mailbox through the same
SMTP provider. The message contains the email address, topic and text that you enter, and the name and
company when you enter them. The account service stores none of these values. To limit how many
messages one address can send, it keeps a hash of your IP address in its rate-limit records. The OpenBot team receives the message
in its mailbox and uses your address only to answer you.

Cloudflare processes account and configuration API requests. It does not carry Team API, file,
message, command, Remote Desktop media, or Remote Desktop input traffic. It forwards sealed iPhone
Live Activity updates, Android Live Updates and phone notifications that it cannot read, and empty
watch widget pushes and Wear OS watch pushes; see
[iPhone Live Activity](#iphone-live-activity), [iPhone notifications](#iphone-notifications),
[Android notifications](#android-notifications), [Android Live Updates](#android-live-updates), [Watch widget updates](#watch-widget-updates) and
[Wear OS watch updates](#wear-os-watch-updates). For an
agent's Slack app, it exchanges the Slack sign-in and serves the install page; see
[Slack connections](#slack-connections). It does the same for the Discord app; see
[Discord connections](#discord-connections). For the OpenBot Telegram bot, it records which
computer answers each chat; see [Telegram connections](#telegram-connections). Cloudflare and the
email provider can keep their own security, delivery, and network logs under their own policies. These provider logs are outside the
OpenBot application database and its daily maintenance task.

The public status page at `status.openbot.run` is on GitHub Pages. GitHub serves it and keeps its
own request logs under its own policy. The page has no analytics and no cookies, and it loads
nothing from other sites. A GitHub Actions workflow checks the OpenBot services about every 5 minutes
with plain requests that carry no account or user data. Incidents on the page come from issues
with the `status` label in the public OpenBot repository. The same workflow sends the public incident
and service state to webhook addresses that the OpenBot team sets, such as a team chat channel. It
sends no account or user data.

Paid server plans use Stripe. You enter card and billing details on Stripe's pages, not in OpenBot.
Stripe sends the account service the subscription state, the plan, its price, the period, and the
account and server IDs that the subscription names, never the card number. When you choose a plan
for a new hosted server, the account service sends Stripe your account email and account ID (to
make the Stripe customer), and the server ID, the plan, the billing period and the currency (to
open Stripe Checkout, `checkout.stripe.com`). When you buy or change a license, it sends Stripe
your account ID, the number of users and the currency, and no names or emails of the users. Before the payment page opens, you give
your billing country and, for a company in the EU, an optional EU VAT ID. The account service saves
them on your Stripe customer, because they decide the VAT. When the VAT ID is of an EU country other
than Poland, the account service first sends only that VAT ID to the EU VAT check service (VIES,
`ec.europa.eu`) of the European Commission, which says if it is valid. When the billing address that you enter on the
payment page is in another country than the one you gave, the account service sends the OpenBot team
the ID of that payment page and the two countries, through a Discord webhook, to check the VAT. When you delete a hosted server, the account service
tells Stripe to cancel its plan. When you manage billing,
the account service sends Stripe your Stripe customer ID, and the subscription ID of the plan you
change or cancel, to open the Stripe Customer Portal (`billing.stripe.com`). Stripe keeps the
customer, invoices and payment records under its own policy, also after the subscription ends.
Billing is off, and Stripe receives nothing, when the account service has no Stripe key.

When a server plan or a license starts or ends, when you cancel or resume its renewal, and when a
payment for it succeeds, fails, or goes back (a refund or a dispute), the account service sends one
message to a private Discord channel of the OpenBot team, through a Discord webhook. The message has
your account email, the plan or the license tier and its number of users, the billing period, the
currency, and the list amount or the amount of the payment. For a custom server, messages about the
subscription also include the full server ID, location, hardware, and storage. Other purchase
messages omit the server ID. No message includes card data or a Stripe ID. Discord keeps the
message under its own policy.

When your hosted server plan ends and the OpenBot team stores the data of the server in its archive,
the same channel gets one message with your account email, the plan, the first 8 characters of the
server ID, the size of the archive and the ID of the machine.
When your hosted server moves to a virtual server of a new plan, the same channel gets one message
with your account email, the plan, the first 8 characters of the server ID, the size of the archive,
the old and the new machine type, and the ID of the old machine.

## Data stored on the OpenBot computer

Proactivity is on by default for new messages you send in main agent chats. You can pause
it in your Settings. A connected client sends your settings to each supported server. Before you
save settings, it uses your device time zone. A disconnected server can use the last settings until
a client reconnects. Each server checks only the messages you sent there. OpenBot sends the agent's
model provider short excerpts, the date and time, your topics, your priorities for that server and
relevant open items for that agent. OpenBot applies secret redaction first.
All agents can review new information throughout the day. There is no fixed daily number of
reviews. Reviews can use your plan or credits. Each server groups updates and gives urgent
changes priority. It keeps a short record of checks that found no useful changes for each
chat and mailbox. It uses this record to wait longer before the next routine check.
You can ask for a review of up to 12 recent messages from the last 7 days. The server can skip
unrelated questions. It can group reminders and send more than one alert a day. The server
uses the time of recent alerts and your responses to set the delay. It checks the time
locally. OpenBot does not send drafts to recipients.

In Settings > Proactivity > Primary agent, you can select one agent per server. This is optional.
The server shows the model before you save. There is no default daily token limit.
You can set a spending limit for this agent. The server checks an estimate
before each request. The final charge can be higher. A server owner can also set a shared
limit for a provider account. This limit applies to Proactivity reviews by all agents that
use that account on the server. The server counts reported costs even when there is
no spending limit. The owner can see the total cost. An older app can still show a
limit of 12 reviews a day after the server update. That limit no longer applies.

The server checks changes to your selected sources. It can compare two plans in one or two messages.
For a possible conflict, the model provider can receive both redacted statements, the local times
and the time difference. The server identifies the language on the host. It can ask the model
to use that language in the same request.
If you assign a mailbox to the same agent, it can compare an incoming reply with a plan from chat.
It can check the sender address against an earlier recipient in Sent. The model provider can receive
redacted excerpts of both the message and the plan. A second request can include a longer excerpt
of that plan if a fact is missing. The review has no tools. The server does not send another
request to announce a result.

Suggestions start in your private list. You can turn on messages from the primary agent.
There is no daily message limit. The server uses alert hours, event times, recent suggestions,
replies and ratings to decide when to contact you. This timing decision runs on the server
without a model request. Only a chat that you alone can view can receive the suggestion text.
A shared chat gets no post. The server can record a clear “No thanks” to a specific suggestion
as a negative rating. It keeps the draft in your list.
A private alert contains no evidence. When you reply in a private chat, the agent can receive
the redacted suggestion and draft to help with your reply. An existing check-in routine continues
to run separately until you pause it.

Go to Settings > Proactivity > Servers to choose which servers can check in. All supported
servers start selected. Each server stores your choice for your account. The Servers list
does not load saved messages or drafts. Turning a server off stops checks and alerts for
you on that server. You stay connected. Your sources and saved items stay on the server.

Choose topics in Settings > Proactivity. When you turn a topic off, its saved items stay on
the server until they expire or you delete them.
They stay out of the list, alerts and review prompts. The model still checks new messages for
the topics that remain on. Turning off Replies also pauses email and GitHub checks and discards
pending email reviews. It keeps your source choices. On desktop and web, open Sources and select
Edit next to the server to remove a source. On a phone, open Proactivity data.

OpenBot can use a later message to change or close a reminder from the same chat.
When you return to a plan, the server can match your message to a reminder from that chat.
It can ask the agent to help with the next step in its reply or check a condition you gave earlier.
This instruction adds no reminder text, draft or message from another chat to the request.
In a shared agent chat, people with access can read your messages and the agent's replies.
They do not get your private list.

For standard checks, an agent can write to you in a main chat that only you can see.
The queue stores a reference to your reminders without the plan text or drafts. OpenBot
checks access again before it sends the check-in request to the model.
For plans from that chat, OpenBot sends the agent's model provider the redacted titles,
reasons, due times, time left and drafts. The reminder note excludes the source messages.
The agent can use its usual tools to check a detail or prepare a draft. OpenBot instructs
the agent to ask you before it takes an action such as sending a message. The agent's
usual tool permissions still apply.

If the server asks the model to write a check-in about mail or GitHub, the provider gets redacted titles, reasons and due
times and an indication of whether a draft exists. It gets no source text or draft for
that check-in and uses no tools. For up to two days, a related message or a direct reply
can give the same provider the check-in and the redacted details of open reminders,
including drafts, if the chat is still private.

Check-ins stay in the chat like other replies. Notifications can show a preview if you
enable previews. If you are a joined member or other people can see the chat, you get a
private alert with no reminder text. You also get this alert if you change the provider
or account after the agent reviews a plan from chat. If the agent fails before it can reply,
OpenBot can send the same private alert while the plan is still due.

If you enable mail, OpenBot checks the selected mailbox and its Sent folder. The selected agent's
provider can receive excerpts of new mail that can need a reply. Your client shows masked mailbox names.
If you give the agent a name, subject and deadline for a reply, the server can keep these
details and a private draft with your follow-up. It compares new mail with the recipient
name and address, subject and message ID in Sent. It does this on the server. It stops
the check when it verifies a reply or reaches the deadline. The server can show you the
result and a draft in your private chat without a new model request. You can dismiss
the follow-up or remove the mailbox to stop the check.

If you enable GitHub, OpenBot checks
the status of pull requests that you link. When you stop a check, the server keeps it for 7 days
so that you can watch it again. When you turn GitHub off, the server removes them. Both sources require an account connection and permission
to administer that server. Both are off by default.

The server keeps your Proactivity items, quoted text, drafts and source references in its SQLite database.
For the primary agent, it can keep up to 60 dated message references for seven days.
It keeps up to 20 suggestions. A schedule conflict expires at the earlier event. Other suggestions
expire after two days. The host checks expiry when it reads the list or runs a check.
The server records the time of the last timed reminder and up to eight recent suggestion times.
When the server reads your primary agent settings or checks for suggestions, it removes
suggestion times older than two days. This also applies when the primary agent is off.
It keeps ratings for 14 days and up to 120 hashes for 30 days to prevent repeats.
Your choices to stop types of suggestions stay until you reset them or delete your Proactivity data.
Deletion keeps the amounts and request references needed to apply limits and count late charges.
It does not delete suggestions already posted in a chat.
If the mailbox does not respond when OpenBot checks a review result, the server can keep
the redacted result for up to two days from receipt of the mail. It checks the mail again
before it shows the result. A change to the mail invalidates the result.
To let you undo an automatic change or reopen a task, the server can keep one previous version,
including its draft. The next change replaces or removes that version. It expires with the item.
Your device can receive the earlier message ID, time and quote. It does not get the earlier draft
unless you restore that version. On desktop and web, your device reads the lists from your servers
when you open Follow-ups, Primary agent, Sources or a private alert. To delete saved follow-ups,
go to Settings > Proactivity > Sources and select Edit next to the server. On a phone, go to
Settings > Proactivity > Proactivity data.
A Proactivity alert has no source text or draft.
Other members do not get your list. A person with access to the server's database can read its data.
OpenBot removes completed and dismissed items after 30 days. It can remove them earlier when the list
is full. Pinned open items stay until you unpin or close them or remove their source. Other open
items expire 30 days after the latest change, deadline or snooze time. When you hide an agent or
lose access to it, the server keeps that agent's items out of your list until the agent is
available again. They still expire on their dates, and deletion of the agent removes them. Delete
Proactivity data clears the list and source settings on that server. It keeps the server off for you and keeps the daily limits.
It leaves your chats and personal account settings in place.

Saved agent memories, their inclusion settings, and their full-text search index stay in the local
SQLite database. Essential memories enter the agent's provider instructions within a fixed size
limit. Other saved memories reach the provider only when the agent retrieves them with a memory
tool. Search runs locally and does not use an external search or embedding service. Memory content
is not included in analytics; provider output uses the application's secret redaction. After every
20 turns of an agent's chat or side thread, after 15 minutes with no new turn, when the user clears
the chat, and when the user closes a side thread, OpenBot sends the agent's profile, its essential
memories, the saved memories that relate most to the conversation, and the new part of the
conversation, with secrets redacted, to the agent's own provider, on the agent's model or on the
provider's lower-priced default model, which proposes memory changes. Nothing else receives them.
Server settings > General > Memory review sets the number of turns (10, 20 or 40) for the agents of
the server, or turns these reviews off; off, no review sends anything. An owner or admin of a joined
server can change it.

When the user sets the memory of an agent to Hindsight or Mem0, that agent saves and finds its
memories in the user's account of that app, through an MCP sign-in that only this agent uses, or
for Hindsight, on a local or self-hosted Hindsight server that the user configures with an optional
API key and bank name. The text that the agent saves, and its search text, go to that app or server,
with the application's secret redaction. OpenBot then sends no memories of that agent to the memory
review. Memories that OpenBot saved before stay in the local database.

Server settings > General > Learn from my browsing is off by default. When it is on, and you or a
team member control a page of an agent's browser, OpenBot records the address of each page (the host
and the path, without the query or the hash, and with each path part that looks like a code or an id
replaced), its title, and the kind and the label of each control
you click. It does not record what you type, field values, password fields, card or one-time code
fields, secret tabs, or private sign-ins. The steps stay on this computer in
`openbot-browsing-steps-v1.json`. The next memory review of that agent sends them, with secrets
redacted, to the agent's own provider, as part of the review above, and then deletes them. Steps that
no review reads are deleted after 30 days. Turning the setting off deletes all recorded steps.

- `~/OpenBot/Agents` contains one workspace per agent. A profile written by a release before the
  bot-to-agent rename holds them under `~/OpenBot/Bots`; the application moves them on first launch.
- `~/OpenBot/Shared` contains managed transfers shared between agents, and
  `~/OpenBot/Shared/Data/agent-data.db` holds the records the agents keep for themselves between tasks.
  Every agent on this computer can read and write every table in that file, and the user can delete any
  table in agent settings.
- `~/OpenBot/Downloads` contains files downloaded by the embedded browser.
- `~/Library/Application Support/OpenBot` contains the OpenBot SQLite database, agent metadata,
  conversations, message queues, direct messages, reactions, read state, attachment drafts and
  indexes, team configuration, local team members and sessions, the browser profiles and their
  cookies, application preferences, and the provider CLIs OpenBot downloads. The downloaded CLIs are kept in
  one store for the whole computer, which no other profile data shares.
- The local team configuration contains team member profiles, password hashes and salts when local
  password sign-in is used, invite and session token hashes, and the team identity key pair.
- `~/.codex` is owned by Codex CLI and contains its login and thread data. OpenBot does not copy or
  manage Codex credentials. OpenBot can read the last 512 KiB of the current Codex session file to
  identify the terminals that Codex is waiting on. This can occur when a message stays unread
  during a command, when you select Stop, or when a turn reaches its inactivity limit. This check
  stays on the computer that runs OpenBot.
- `~/.claude` is owned by Claude CLI and contains its login and session data. OpenBot does not copy
  or manage Claude credentials.
- The MCP sign-ins are kept in `~/Library/Application Support/OpenBot`, encrypted by the operating
  system's secret storage in the same way as provider API keys. One record per server address holds
  the client registration and the access and refresh tokens. Removing the server in settings, or
  choosing Sign out on it, deletes its record. These values are redacted from logs, exports and diagnostics.
  The port and secret of the local MCP sign-in server are kept in
  `~/Library/Application Support/OpenBot/openbot-mcp-oauth-proxy-v1.json`, encrypted in the same way.
- The GitHub connection (Marketplace › Apps › GitHub) is kept in
  `~/Library/Application Support/OpenBot/openbot-github-connector-v1.json`, encrypted by the operating
  system's secret storage. It holds the GitHub access and refresh tokens, the account name, ID and
  avatar address of each connected account (up to 10), and the port and secret of the local GitHub
  MCP server.
  The server masks secrets in GitHub tool text, metadata and structured data before it makes pages.
  For a large GitHub reply, the server can keep the next pages in host memory for up to five minutes.
  The cache has an 8 MiB limit. A page read checks the current account and repository credentials
  on the host. It does not send the original operation to GitHub again. When OpenBot detects a
  loss of access, it discards the affected pages, including search results that can contain data
  from that repository. Disconnecting clears the cache.
  While the connection is on, `provider-state/github` in the same folder holds the access token of
  each connected account, the account names, the owners that each account reaches, and the OpenBot
  GitHub App's installation tokens in plain text, with mode 0600, for `gh` and `git` in agent tools.
  Removing one account deletes its tokens from that folder. OpenBot deletes that folder when you disconnect and when the app closes; after a crash
  it stays until the next start. The tokens are redacted from logs, exports and diagnostics.
- The Link payment account (Server settings › Vault › Cards) is kept in
  `~/Library/Application Support/OpenBot/openbot-link-account-v1.json`, encrypted by the operating
  system's secret storage. It holds the Link access and refresh tokens and the account email.
  Disconnect deletes the file and asks Link to revoke the sign-in. A one-time Link card is not
  stored: OpenBot reads it from Link for each fill and types it into the page. The tokens and the
  card number are redacted from logs, exports and diagnostics.
- The NEAR Intents wallet (Server settings › Vault › Crypto) is kept in
  `~/Library/Application Support/OpenBot/openbot-near-wallet-v1.json`, encrypted by the operating
  system's secret storage. It holds the payment grant token, the owner's passkey credential ID and
  public key, the agents that can pay, the payment rules, today's spend, and the payments that wait
  for an answer. The app window never receives the token. Disconnect deletes the
  file. The token is redacted from logs, exports and diagnostics.
- The ElevenLabs API key for dictation and spoken replies is kept in
  `~/Library/Application Support/OpenBot/voice-api-key.json`, encrypted by the operating system's
  secret storage. The app window never receives the key back. Remove key in **Settings → Voice**
  deletes the file. The key is redacted from logs, exports and diagnostics.
- The Groq API key for dictation is kept in
  `~/Library/Application Support/OpenBot/groq-api-key.json`, encrypted by the operating system's
  secret storage. The app window never receives the key back. Remove key in **Settings → Voice**
  deletes the file. The key is redacted from logs, exports and diagnostics.
- The restricted Stripe key of the CRM is kept in
  `~/Library/Application Support/OpenBot/crm-stripe-key.json` on the computer that runs OpenBot (on a
  joined server, on that server), encrypted by the operating system's secret storage. The app window
  receives only its last four characters. The customers, plans and payments that the sync copies from
  Stripe go in the CRM tables of `openbot.db`, as rows that a person adds. Disconnect on the CRM page
  deletes the key file; the copied rows stay until a person deletes them. The key is redacted from
  logs, exports and diagnostics.
- The email accounts of the Email page are kept in
  `~/Library/Application Support/OpenBot/email-accounts.json` on the computer that runs OpenBot (on a
  joined server, on that server): the address, the name, the user name, the IMAP and SMTP server
  settings, and the password, encrypted by the operating system's secret storage. The app window
  never receives the password back. Tags and sender rules are kept in `email-preferences.json` in the
  same folder. The mail itself stays on the mail server. So that the page opens at once, OpenBot keeps
  the folder list and the first page of up to 160 mail lists (subject, sender, recipients, date, flags
  and a short preview, no bodies or attachments) in `email-cache.bin` in the same folder, encrypted
  with the key of the operating system's secret storage. So that a conversation opens at once, it also
  keeps the text of the conversations that you opened and of the 20 newest conversations of the inbox
  (sender, recipients, subject, date, flags, message text and the names and sizes of attachments, not
  the attachment files) in `email-threads.bin`, encrypted the same way: at most 400 conversations
  and 24 MB, the oldest removed first. Without secret storage it keeps neither file.
  Remove mailbox deletes the account and its rules from these files and its mail from
  `email-cache.bin` and `email-threads.bin`; turning Email off deletes both files. The password is
  redacted from logs, exports and diagnostics.
- The xAI API key for spoken replies is kept in
  `~/Library/Application Support/OpenBot/xai-api-key.json`, encrypted by the operating system's
  secret storage. The app window never receives the key back. Remove key in **Settings → Voice**
  deletes the file. The key is redacted from logs, exports and diagnostics.
- The API key of the voice server is kept in
  `~/Library/Application Support/OpenBot/voice-server-key.json`, encrypted by the operating system's
  secret storage. The app window never receives the key back. Remove in the Voice server section of
  **Settings → Voice** deletes the file. The key is redacted from logs, exports and diagnostics.
- The Bitwarden connection keeps a CLI session key in process memory only. OpenBot does not
  save it to a file. Disconnect, eight hours without vault use, and app exit stop this connection.
  The log redactor can retain values in memory until exit to mask later messages.
  The Bitwarden CLI keeps its own encrypted vault cache. OpenBot reads login items in the folder
  `Shared with OpenBot`. Agents receive item ids, titles, and usernames; passwords and authenticator
  codes go through the main process to the browser page. This folder is an OpenBot access rule;
  the CLI session key can decrypt the wider vault. Use a separate Bitwarden account if you need
  the password manager itself to enforce that separation.
  An owner or admin of a joined server can connect that server's Bitwarden or Vaultwarden in
  Marketplace › Apps › Bitwarden with the server address, the personal API key and the master password. They
  go once, over the encrypted connection, to the server, which keeps them in
  `openbot-bitwarden-connector-v1.json` in its application data folder, encrypted by its operating
  system's secret storage, so it can unlock again after a restart. Its CLI keeps its own encrypted
  vault cache in `provider-state/bitwarden-host` in the same folder. The computer that sent them does
  not keep them, and no answer from the server carries them. Disconnect deletes the file and the
  cache. The API key and the master password can open the whole vault, not only the shared folder.
  They are redacted from logs, exports and diagnostics.
- The 1Password connection (Marketplace > 1Password) is kept in
  `~/Library/Application Support/OpenBot/openbot-onepassword-connector-v1.json`, encrypted by the
  operating system's secret storage. It holds the service account token and the account ID only.
  OpenBot keeps the list of logins (titles and web addresses) in memory, never on disk. Before
  asking you to take over a browser tab, OpenBot can check 1Password for a login for that site.
  Only the browser fills a password or a one-time code on the matching page. OpenBot never sends
  either value to an agent, a provider, a log or a team member. The token and each filled value
  are redacted from logs, exports and diagnostics. An owner or admin of a joined server can paste a
  service account token for that server in Marketplace › Apps › 1Password. The token goes once, over the
  encrypted connection, to the server, which keeps it in the same file on its own disk. The
  computer that sent it does not keep it, and no answer from the server carries it.
- The Proton Pass connection (Marketplace › Apps › Proton Pass) runs Proton's `pass-cli`, which
  OpenBot downloads from proton.me and checks against a pinned SHA-256. The computer or server talks
  to Proton directly. A sign-in on Proton's web page makes an agent access key that reads only the
  vault `Shared with OpenBot`; you can also paste an agent access key that you made. OpenBot keeps
  only that access key, in `openbot-protonpass-connector-v1.json` in its application data folder,
  encrypted by the operating system's secret storage, and the CLI's session in
  `provider-state/protonpass-host` in the same folder. An extra password goes to the CLI once,
  through a pipe, and is not saved. OpenBot keeps the list of logins (titles, user names and web
  addresses) in memory, never on disk. Each time it reads a login, the CLI sends Proton the reason
  "OpenBot fills this login in its browser." A password or a one-time code goes only to the browser
  page that it fills, never to an agent, a provider, a log or a team member. The access key, the
  extra password and each filled value are redacted from logs, exports and diagnostics. An owner or
  admin of a joined server connects that server's Proton Pass from their own computer or phone: the
  sign-in page opens there, and the access key or the extra password goes once, over the encrypted
  connection, to the server. No answer from the server carries it. Disconnect deletes the file and
  the session; the agent access key stays on your Proton account until it ends after one year or
  you remove it in Proton Pass.
- The Vault (Server settings › Vault) is kept in
  `~/Library/Application Support/OpenBot/openbot-vault-v1.json`, encrypted by the operating system's
  secret storage. It holds the logins, payment cards (number, expiry, security code, name), contact
  info and API keys (variable name, key, notes) that the user saves. A login can also keep a two-step
  (authenticator) setup key. OpenBot makes its sign-in codes on this computer; the key itself never
  leaves it, and no window, phone or agent gets it back after it is saved. On Linux with no keyring, OpenBot
  encrypts it with its own key file, as [Data stored by the central account service](#data-stored-by-the-central-account-service)
  tells. The file never leaves this computer. An owner or admin of a joined
  server can open that server's Vault in Server settings, from the desktop app or the web app: the
  list goes over the encrypted connection with no password, card number, security code, API key or
  two-step key, and one of the first four goes to them only when they show or copy it. A server with
  `vault-v3` also sends the current two-step codes, each valid for its short period. The iPhone app shows the same list and never
  asks for a password, a card number, a security code or an API key: a new one that the owner or admin types on
  the phone goes once to the server, and the phone does not keep it. The same applies to a two-step key that the
  owner or admin pastes, scans with the camera or reads from a screenshot on the phone: the phone keeps it in memory
  only, makes the first codes from it so the user can check it on the site, and sends it once to the server on save.
  The camera picture and the screenshot stay on the phone. Other team members cannot read it. An agent gets the login sites and usernames, the card names with their last
  four digits and expiry, and the contact info; it never gets a password, a card number, a security
  code, two-step key or login notes. It can enter a two-step code into a sign-in page with the secure
  sign-in card, as it does a password, and save a setup key that a site shows when the user asks it to
  turn on two-step verification; only a person's message can start that save. An agent can add and change contact info, change the username of a login (not
  its site) and the name, expiry and billing address of a card, and delete items, with no approval: the
  chat shows each change, and an item that an agent adds keeps the agent's name. Agents cannot see,
  add, change or delete a Vault API key as an item. When an agent lists its API keys, OpenBot writes
  each Vault key that the agent can use, readable only by the user, to
  `~/Library/Application Support/OpenBot/agent-api-keys/.vault/<agentId>/<NAME>`, outside every
  workspace, and gives the agent the path. All agents run as the same system user, so every agent on
  the server can read these files in its commands, also the files of a key that is for other agents
  or for "Only this agent". The choice of agents controls which agents OpenBot gives a key to; it does
  not keep a key from the other agents. A changed
  key is written again, and a deleted key or a Vault that cannot be read removes its file, also at
  start. When an agent has a key folder from 0.69 or earlier, or from a save without a Vault, each key
  for that agent only is also readable in that folder, `agent-api-keys/<agentId>/<NAME>`: a link to the
  Vault file, or, where Windows does not allow links, a copy of the key that is readable only by the user
  and follows the same rules. API keys are redacted from logs, exports and diagnostics. A password that the
  user types into the secure sign-in card goes to the Vault only while Save to Vault is checked. On a
  joined server, the box starts checked, any member can save, and the password goes to that server's
  Vault, not to the Vault of the computer where it was typed. All agents of that server can then sign
  in with it. Only an owner or admin can show it in the server's Vault. The
  first card fill on a site waits for the server owner's approval; team members and messaging
  services cannot give it. The card then keeps that site and the origins of its card frames, and
  later fills there need no approval; the user can remove a site in the card. The
  browser types those values into the page, where the page's own scripts can read them, as they read
  what a person types. Until that page navigates, the agent cannot take a screenshot, evaluate
  script or record in that tab, and its snapshots hide the card fields. Passwords and card numbers
  are redacted from logs, exports and diagnostics, also in the desktop app of an admin who showed
  or copied one. A CSV import is read on this computer, from its own file dialog or from the text of
  a CSV export that an owner or admin picks in the iPhone app (`vault-import-v1`). That text goes once
  over the encrypted connection; the answer carries only the counts, and the phone deletes its copy
  of the file after it reads it.
- `~/Library/Application Support/OpenBot/logs/trace.ndjson` is a local trace of IPC calls,
  provider turns, main-process failures, and the steps of each connection to a joined server. Each
  line holds a time, the IPC channel name, the turn origin, the failure origin (`uncaughtException`
  or `unhandledRejection`) or the connection step (such as `remote-connect:ticket`), the duration,
  and the outcome word. A connection step does not name the server. The failure's error text goes only to the redacted log. The trace holds no payloads,
  messages, URLs, paths, or identifiers, and it goes through log redaction before it is written. It
  is kept to two files of 2 MB each and is never sent. It also records the exit of a renderer or
  helper process with its reason word and process type, each main-process delay of 1 second or more
  with the phase word described above, and the reason that OpenBot quit (such as
  `main_window_closed` or `quit`).
- `~/Library/Application Support/OpenBot/logs/main/main.log` holds the redacted lines of the main
  process: startup failures, uncaught errors, the reason that OpenBot quit, and why an update check,
  download or install failed. It is kept to two
  files of 1 MB each and is never sent.
- `logs/providers/providers.log` in the OpenBot data directory holds provider diagnostics.
  The local turn measurements include the time, provider, operating system, end status,
  elapsed times, command and request counts, input token counts, cost and cost source when available.
  They contain no command text, output, messages or agent, chat or turn IDs. OpenBot keeps two
  log files of about 1 MB each on the host. It does not send these measurement lines to analytics.
- OpenBot keeps crash dumps of its own processes in the `Crashpad` folder of its user data
  (`%APPDATA%\OpenBot\Crashpad` on Windows). A dump holds part of the memory of the process that
  crashed, which can include conversation text, tokens or other secrets, and cannot be redacted.
  Dumps are never uploaded or added to a diagnostics export. Crashpad deletes old dumps by itself.
  Do not attach a dump to a public issue. At the next start, OpenBot counts the dumps that a run
  left after its last sign of life, by file name and time only, and the analytics event below sends
  that count, never a dump, a name or a path.
- `~/Library/Application Support/OpenBot/openbot-run-marker-v1.json` holds the app version, the
  start time and the last sign of life of the current run, written once a minute, whether the
  computer slept, and whether a quit started or ended. At the next start, a run that did not quit
  cleanly sends one product analytics event: the phase, the previous app version, a coarse uptime
  class, the dump count, whether the computer slept or started again, and whether it is a server.
- `~/Library/Application Support/OpenBot/logs/resources.ndjson` holds one line a minute: the memory
  and CPU use of each OpenBot process group and provider id, the used JavaScript heap size
  of the main process, the heap sizes and DOM node count of the app windows, the main process delay
  and its phase, the number of agent database statements, active turns and browser tabs. It holds
  no process IDs, program names, command lines or paths. It is kept to two files of 1 MB each and is never sent.
  `~/Library/Application Support/OpenBot/openbot-resource-summary-v1.json` holds the totals of
  today and of the previous day for the daily analytics summary and the diagnostics export.
- `~/Library/Application Support/OpenBot/logs/stall-profiles.ndjson` holds one line for a minute in
  which the main process froze for 2 seconds or more, twice in a row: the functions of OpenBot's code
  that used the time, and their callers. A line holds function names, the file name of an OpenBot
  file, package names and Node module names. It holds no directories, arguments, values, queries or
  text of the user. It is kept to two files of 256 KB each. The five heaviest functions of a line
  also go out as one product analytics event, at most once in 6 hours.
- On a server, `logs/main-stall-stacks.ndjson` in the same folder holds one line when the main
  process stops for 3 seconds or more with 1.5 GB of memory or more, or uses 3 GB of memory or more:
  the memory of the process and up to five stacks of the main process, one second apart. A stack
  holds function names, the file name of an OpenBot file, package names and Node module names. It
  holds no directories, arguments, values, queries or text of the user. A process writes at most
  three lines, 10 minutes apart. It is kept to two files of 256 KB each and is never sent.
- `~/Library/Application Support/OpenBot/openbot-push-notifications-v1.json` holds, for each member
  phone that gets notifications from this host, the session ID, the member ID, the Apple or Firebase
  push token, the secret that seals the notifications, the interface language, and the notification
  choices. Only the user can read the file, and it is not in the diagnostics export or the data
  export. See [iPhone notifications](#iphone-notifications) and
  [Android notifications](#android-notifications).
- `~/Library/Application Support/OpenBot/openbot-agent-notification-levels-v1.json` holds the
  notification level that the owner and each member of this host chose for the whole server and for
  each agent ("All activity", "Only when it needs me" or "Nothing"), by member ID and agent ID. Each member reads and
  sets only their own levels, and the host applies them to the desktop notifications of this computer
  and to the notifications that it sends to that member's phones. A removed member's levels are
  deleted. It is never sent to the OpenBot account service.
- `~/Library/Application Support/OpenBot/openbot-notification-rules-v1.json` holds the notification
  rules that the owner and each member of this host saved: which kinds of notification they get, on which
  devices, the mute of the server, of each agent and of each channel, and when the phone waits for them
  to be away, by member ID, agent ID and channel ID. Each member reads and sets only their own rules, and
  the host applies them as it applies the levels. A removed member's rules are deleted. It is never sent
  to the OpenBot account service.
- `~/Library/Application Support/OpenBot/openbot-sidebar-pins-v1.json` holds the agents and channels
  that the owner and each member of this host pinned, in their order, by member ID, with agent and
  channel IDs only. Each member reads and sets only their own list, so their desktop app, web client
  and phones show the same pins. A removed member's list is deleted. It is never sent to the OpenBot
  account service.

Attachments copied into OpenBot remain in managed storage after their original file is moved or
deleted. By default, all agents share one embedded browser profile, including cookies and website
sessions. An agent can instead use a profile of its own, or a named profile that only the agents
assigned to it share. Profile names stay in the local database of the computer that runs the agents.
On a joined server, an owner or admin reads the names, colors and agents of the host's profiles through
the encrypted host connection, and each member reads the name and color of the profile of a browser tab
that they can see. Cookies and site data of a profile do not leave the host. Clear data and Delete
remove the cookies and site data of a profile.
Websites receive the browser's Chromium user agent. HTTPS sites and local loopback HTTP sites also
receive basic client hints with the Chromium major version, operating-system name, and desktop flag.
Google account requests also receive the OpenBot version for sign-in compatibility.

## Remote Team API

When the owner publishes OpenBot, the app starts an authenticated Team API on a localhost port. The
client and host use a separate OpenBot Signal service to establish WebRTC. Signal carries
short-lived authentication, SDP, and ICE messages. If the WebRTC data channels are slow to open,
the client and host can also connect through a WebSocket relay on Signal. Both devices encrypt the
Team API data end to end. Signal can see connection metadata, frame sizes and timing. It cannot
read the encrypted content and does not store it or write it to logs. Remote
Desktop media and input use a separate WebRTC connection. A paste in the Remote Desktop viewer
sends the member's clipboard text to the host, which puts it on the host's clipboard. The live browser view sends compressed
images of the host's browser tab, and the watching member's pointer and key input, through the
desktop channel of the Team API connection. ICE uses a direct peer-to-peer path when possible. If a direct path is not possible, encrypted WebRTC traffic uses an OpenBot coturn relay.
When the owner selects **Private network** in Settings › Mobile Connect, the host gets no STUN or
TURN server and disables the WebSocket relay. Team API connections then use only
addresses on a private network, such as the Wi-Fi or a Tailscale tailnet. The desktop media
connection gets the same empty server list for each new stream, so it also uses only a direct path,
which can be a public IPv6 address of the computer. Sign-in and Signal messages do not change.

When an owner or an admin opens Server settings › General, the host sends a few `GET /health/ready`
requests to each OpenBot Signal machine to measure its latency. The requests carry no account, server
or chat data. When the owner or admin chooses a Signal machine, the host keeps the choice in a local
file and sends only its name (such as `au`) with each Signal ticket request to the account service.

The phone app shows a Remote Desktop in a web view that loads the host's viewer from a server on the
phone's loopback address (`127.0.0.1`). That server takes only requests with a random token, serves
one session, and stops when the screen closes. The viewer's files and its signaling go to the host
through the encrypted Team API connection; the video and input use the separate WebRTC connection as
on desktop. The phone does not store the viewer's files, the screen, or the connection stats that its stats
sheet shows; Copy in that sheet puts them on the phone's clipboard only when the user taps it. It asks for Face ID, Touch ID
or the phone unlock before a session, ends the session when the app leaves the foreground, and on
Android does not allow screenshots or screen recording of the screen while it is open.

On Android, the phone app turns off Content Capture for its window. The system's content capture
service, such as Android System Intelligence, does not get the text of the app's screens, such as chat
messages. Accessibility services and autofill do not change.

Agents, conversations, queues, direct messages, attachments, browser data, prompts, approvals, and
Remote Desktop data remain on the host. The central account service does not copy them into D1 or
R2. The Signal relay passes encrypted Team data in transit only. The host does not need a public
inbound port. Signal also passes to a host the Slack events of an agent's Slack app, the
Discord mentions of the Discord app, the updates of the OpenBot Telegram bot, the GitHub events of
the repositories that its GitHub triggers watch, and the requests to webhook routines, in transit;
see [Workflows](#workflows), [Slack connections](#slack-connections),
[Discord connections](#discord-connections), [Telegram connections](#telegram-connections), and
[Webhook routines](#webhook-routines). For Discord and Telegram, Signal also carries the host's
answers to the platform. For a Google MCP server, Signal carries only the host's token requests to
Google and Google's answers; see [Other network connections](#other-network-connections).

An owner or admin of a joined server can manage its host from their own computer, or from the
browser client at `/app`. A provider API key, a custom endpoint key or header, the code that a
provider sign-in page shows, and a new server logo then travel from that computer or browser to the host over the same encrypted team connection. The
browser does not store a key. The host stores them as it stores a change made on the host.
No response returns a key, and neither computer writes request bodies to its logs. For a sign-in on
another device, the host sends the provider's sign-in link, and for Codex, Grok, Cline and Kimi its
one-time code, to that computer or browser, which shows them and opens the link only when the admin
asks. The provider's CLI on the host receives the login; no token travels to the admin.

## Obsidian plugin

The [OpenBot plugin](apps/obsidian-plugin/README.md) reads text when you attach the open
Markdown note or a selection. This includes unsaved changes. It keeps a copy in the panel
until you remove it, replace it, send the message, change chats, or close the panel. It does
not index the vault, open linked files, or change notes.

When you send a message, the plugin includes the file name and the text you attached.
It masks recognized secrets before the preview and before sending. Other private information
can remain. The plugin sends the message to the selected agent's main chat. The
[Remote Team API](#remote-team-api) carries the chat over an encrypted connection. The server
stores the message in the chat. The agent's provider and other members with chat access
can receive the text. Removing the plugin or signing out does not delete sent messages.

The plugin writes to the clipboard only when you select **Copy**. It does not read the clipboard.

The plugin uses `https://api.openbot.run` or the service you select. It sends an email
address, the sign-in code, a random device ID and the device name `Obsidian` to sign in.
It uses the account service to list servers and get connection tickets. Signal sets up WebRTC.
A TURN relay can carry the encrypted traffic. If WebRTC is slow to connect and both ends
support the Team relay, Signal can carry the encrypted chat over WebSocket.
The plugin has no client analytics.
The [account service](#data-stored-by-the-central-account-service) and server handle sign-in
and chat activity as they do for other connected clients.

The plugin puts the session token, account ID, email address and service address in
Obsidian secret storage. It keeps the device ID and server public keys in local storage
for that vault. It uses the service address, account ID and server ID to find each key.
The keys let it check the server identity on later connections.
Sign-out clears the local session and requests revocation from the account service.
It leaves the device ID and server public keys in place. If the service is offline, revoke
the session in the OpenBot account settings when you have a connection.

## Browser extension

The OpenBot browser extension (`apps/browser-extension`) signs in through openbot.run. It opens the
web app in the browser's sign-in window; when you are signed in there and press **Allow**, the web
app asks the account service for a one-time code and sends it only to the extension's own address,
which the browser gives to that extension alone. The code lasts two minutes, works once, and works
only with a secret that the extension kept, so a page that sees the code cannot use it. The extension
can also sign in with an email code, as the phone app does, or with the OpenBot app: you type your
email, the extension shows a number, and the desktop app, the web app or the phone app of that account
asks you to tap the same number. For this request the account service keeps the account it is for,
the extension's id, the browser's operating system (from its user agent), the number, the three
numbers it shows, the state of the request (waiting, approved, denied or blocked by a wrong number)
and its times. It keeps a hash of the extension's poll token, never the token. The request ends after
five minutes, and the account service deletes it a day after that. When you snooze requests, it keeps
the time until which it shows no requests to your account, and deletes it when that time ends or when
you turn requests back on in Settings → Profile. An email with no account, a snoozed account and an
account that has had 10 requests in the last hour get a request that no app shows, so the extension
cannot find out which emails have an account. Either way, the session shows in your account's device list as "Chrome
extension", and you can end it there or with **Sign out** in the extension. The extension keeps the
session, a random id for this browser, the server you chose, the Team protocol of each server and
the servers' public keys in the browser's extension storage, which only the extension can read.
Sign-out removes the session and the chosen server. It keeps no chats, agents or files: it reads
them from the server through the same encrypted connection as the web app each time the side panel
opens, and they go when the panel closes.

Dictation in the extension uses the microphone only while you record. The recording goes through the
same encrypted connection to your server, and the server turns it into text with its own speech
recognition (Settings → Voice on that server: a model on the server, or the voice service that its owner
set up there). The server keeps no recording. The text goes into your draft, and nothing is sent until
you press Send. The extension never sends the recording to OpenBot or to a speech service itself.

On X (x.com and twitter.com), the extension runs a script on the page. It reads only the reply that
you write. When the reply mentions @OpenBot_ and your server has the X agent, the reply button
changes. When you click it, the script reads the post that you answer, the posts above it in the
conversation and the rest of the author's thread (names, @handles, times, addresses, text and picture
addresses), but not the replies of other people. X posts your reply at once, and the extension sends
the post with your reply's words through the encrypted connection to your own server, as a message to X
Desk. When your server does not answer, the extension keeps the post in the browser's extension storage
on this computer, also over a browser restart, and tries again for up to 7 days (23 hours when an
earlier attempt may have reached the server); then it deletes the post and tells you with a browser
notification. Nothing goes to OpenBot,
and nothing is sent when you do not click. To find the parts of the page, the extension
asks openbot.run once an hour for the newest list of page selectors; that request carries only the hash
of the list that it has. Except for shared tabs (below), the extension does not read your tabs or the
pages you visit. The extension's product analytics, which "Product analytics" describes,
go to OpenBot's self-hosted analytics and contain none of this content.

Shared tabs are always on while you are signed in to the extension; to stop them, sign out. Your
open tabs are shared only with your own agents, and an agent uses them only for a message that you
send from the side panel; for a message in the OpenBot app, it uses its own browser. The extension tells
your server the address, title and active state of your open web tabs (at most 50, the tab that you
look at first), through the same encrypted connection, when they change and every 30 seconds. When an
agent works in a tab, the tab joins a Chrome tab group named "OpenBot", unless it is in another group. When an agent acts on a site for the
first time, the side panel asks you (Allow once, Always for this site, Deny); the sites that you allow
always stay in the browser's extension storage until you remove them in the side panel's Settings. The extension
always asks again before an agent types into a password or payment field, downloads a file, or acts
on a page that signs in to an app or gives an app access. To read and use a tab, the extension uses
Chrome's debugger on that tab, and Chrome shows its own bar while it does. What an agent reads goes
to your server: the page text and the list of its buttons, links and fields (not the values of
password or payment fields), screenshots of the visible page, and addresses. Text that an agent types
goes from your server to the page. Nothing goes to OpenBot. Your server forgets the shared tabs at the
latest 75 seconds after the extension stops.

## Sharing your computer with a joined server

The desktop app can let the agents of a joined server use this computer: run commands in your shell,
read, write and list files, open links and files in your apps, and take a screenshot of the main
display. It is off by default, and you turn it on for each server in Server Settings > General. While
it is on, the app tells the server a random computer id, the computer's name, its system, your home folder, your shell and
the approval mode, through the same encrypted connection, when they change and every 30 seconds. Only
a message that you send yourself can make an agent use your computer. In "Ask each time" mode, the app
asks you before each action (Deny, Allow, Always allow this agent); "Always allow this agent" lasts until the app quits.
In "Full access" mode, the app does not ask, so the people who control the server can control this
computer. What an action returns goes to your server and to the model provider of the agent: command
output, file contents, folder lists and screenshots. Text that an agent writes goes from your server
to your files. Nothing goes to OpenBot. Your server forgets the computer at the latest 75 seconds after
the app stops sharing.

## Other network connections

Network traffic can also occur when:

- the local Codex App Server connects to OpenAI;
- the local Claude Agent SDK connects to Anthropic through Claude CLI;
- a user or an agent visits a page in the embedded browser;
- a user submits text that is not a web address in the browser address bar, which sends the query to Google Search;
- a user clicks a web link in a chat of the desktop app or the web client, and it opens in the
  system browser or a new browser tab. OpenBot adds `utm_source=openbot` to the address, so the
  site can see that the visit came from OpenBot. It adds nothing else. It does not change a link that already has a `utm_source`,
  a link to a local or private address, or a link with sign-in or signature values such as `state`,
  `code`, `token` or `X-Amz-Signature`;
- a chat shows content from another web site. "Load remote content in chats" is on by default, and
  a server on a version before 0.81.0, which does not have the setting, counts as on. The
  server owner or an admin can turn it off for everyone on the server. When the setting is on, the
  device that shows the chat loads these pictures, the site icon of each link (`/favicon.ico` on
  the link's site), diagram pictures, and the content that pages load, from the addresses in the
  message, as a browser does. While the setting is off, the app makes no such request until a user
  clicks: a picture shows "Load picture", a diagram that names a picture shows "Load diagram", a
  link shows no site icon, an agent page or an HTML file preview shows without scripts and remote
  content until the user clicks "Run page", and a backdrop page shows without scripts and remote
  content;
- a locally installed Codex plugin connects to its service;
- an MCP server the user enabled is reached at its own address, and, when that server asks for a
  sign-in, OpenBot connects to the server's authorization service to register itself, to exchange
  the grant the browser returns, and to renew the token. When the user signs out of the server or
  removes it, OpenBot sends the tokens it deleted to that same service once, to revoke them.
  Agents reach a server that OpenBot signed in to through a local server on `127.0.0.1`, which adds
  the token to each call, so the token does not go to the agent's process.
  That local server tells the MCP server that the client is OpenBot: it sends
  `User-Agent: OpenBot/<version>` and, when a session starts, the client name `openbot`, the
  OpenBot version and the title `<agent name> (OpenBot)`, so the server can show which agent made a
  change. Nothing else about the user's agents, conversations or files is sent in those requests. The
  registration names OpenBot's logo at `openbot.run`; an authorization service that shows it on its
  sign-in page can make the browser load it from `openbot.run`. Meta Ads takes no loopback address,
  so its sign-in page sends the browser to `https://openbot.run/oauth/mcp-callback` with the grant
  and the sign-in's random state. The account service keeps nothing and sends the browser on at once
  to `127.0.0.1` on the same computer. The grant cannot be used without a code that only OpenBot on
  that computer holds. For Google's MCP servers (Gmail,
  Google Drive, Google Docs, Google Sheets, Google Slides and Google Calendar), OpenBot uses its own Google sign-in
  app and does not register. The two token requests of that sign-in, the exchange of the grant and
  the renewal of the token, go through OpenBot's Signal service (`signal.openbot.run`) with a ticket
  of the computer, because only Signal holds the app's client secret. Signal passes the grant, the
  PKCE verifier or the refresh token to Google, and returns Google's answer with the new tokens to the
  computer. It does not store or log them. With each of these requests the computer also sends, for
  the daily OpenBot limit of that Google app, a hash of the app and the account (not the email address),
  the day and the number of calls on that day. Signal keeps the highest number for each computer and
  account in memory until the end of the day, Pacific time. For Gmail, Google Calendar and Google
  Drive, the computer also sends the month, the number of calls of the server in that month and a
  receipt that the account service signed with the credits that the server paid this month. Signal
  uses them only to answer that request and does not keep them. The tokens stay on the computer, and the emails, files and
  events that an agent reads or changes go between the computer and Google directly, not through
  Signal. When an agent asks to send a Gmail draft, the computer reads the draft from the Gmail API
  (`gmail.googleapis.com`) with the token of that Gmail sign-in and shows its sender, recipients,
  subject and body in the conversation. Only when the server owner or an admin presses Send does the
  computer ask the Gmail API to send it. When an agent asks to save the attachments of a Gmail thread
  or message, the computer reads that thread or message and its attachments from the Gmail API with
  the same token and saves the files in the agent's workspace. The token does not go to the agent or
  its provider;
- an owner or admin pastes a GitHub link into the Marketplace Skills search. The computer that runs
  OpenBot, or the joined server, reads that public repository from `api.github.com` and
  `raw.githubusercontent.com` without a GitHub account, with `User-Agent: OpenBot`. It reads the
  commit, the file list and each `SKILL.md`, and when the user adds a skill, the files of that skill
  folder. The requests carry the repository, the folder and the commit, and no other user data. The
  skill is kept with the agent like a Marketplace skill;
- an owner or admin connects Stripe on the CRM page. The computer that runs OpenBot, or the joined
  server, sends the restricted key to `api.stripe.com` and reads the account name, customers,
  subscriptions, invoices and products of that Stripe account, when the key is connected,
  every 5 minutes, and on Sync now. OpenBot only reads: it sends no CRM data to Stripe, and the
  requests carry no other user data. Disconnect stops the requests;
- an owner or admin adds a mailbox on the Email page. To find the server settings of an address that
  OpenBot does not know, the computer that runs OpenBot, or the joined server, asks the domain of the
  address for its settings file (`autoconfig.<domain>` and `<domain>/.well-known/autoconfig`, with
  the address, as mail apps do), asks Mozilla's settings list at `autoconfig.thunderbird.net` with the
  domain only, and reads the MX and SRV records of the domain through the system's DNS. Then it
  connects to the IMAP and SMTP servers of the account over TLS, signs in with the password, reads
  folders and messages, sends the messages that a user writes, and keeps one connection open to the
  inbox, so new mail shows at once and sender rules move it. While Email is on, it also checks the
  folders every 30 seconds and loads the mail lists that changed, also when the page is closed. These
  connections go only to the mail servers of the account. Remove mailbox stops them;
- the user presses Install on the 1Password page. OpenBot downloads the 1Password CLI release that it
  pins from `cache.agilebits.com`, checks its SHA-256, and keeps it in
  `~/Library/Application Support/OpenBot/provider-state/1password-cli`. The request carries no user
  data;
- the user dictates or starts a voice conversation for the first time, or presses Download in **Settings →
  Voice**. OpenBot downloads the speech model that it pins, Parakeet TDT, Parakeet Unified EN,
  Underdog Bark 3.0 Plus, Whisper turbo, Cohere Transcribe or Lomasub-open, from `huggingface.co`, checks its size and SHA-256, and keeps it in `runtimes` in
  the application data folder. The request carries no user data. Dictation audio from these models
  stays on the computer, and the chosen model and language are saved in `voice-preference.json` in
  the same folder;
- the user selects ElevenLabs Scribe v2 Realtime in **Settings → Voice** and dictates or talks in
  a voice conversation. While the microphone records, or when a voice conversation turn ends, OpenBot streams the
  audio and the chosen language to `api.elevenlabs.io` with the user's own API key, and receives the
  text. Nothing else is sent: no conversation, file or agent instruction. ElevenLabs handles the
  audio and the text under its own policy and the user's ElevenLabs plan. The local models send
  nothing;
- the user selects Groq Whisper large-v3 turbo or Groq Whisper large-v3 in **Settings → Voice** and
  dictates or talks in a voice conversation. When the recording stops, or when a voice conversation turn ends,
  OpenBot sends the recorded audio, the chosen model and, when the user set one, the language to
  `api.groq.com` with the user's own API key, and receives the text. Nothing else is sent: no
  conversation, file or agent instruction. Groq handles the audio and the text under its own policy
  and the user's Groq plan;
- the user sets up a voice server in **Settings → Voice**. OpenBot sends requests only to the address
  that the user enters, with the user's API key when there is one. To connect, it lists the server's
  models and voices. When the server does dictation, OpenBot sends the recorded audio, the chosen
  model and, when the user set one, the language to `/v1/audio/transcriptions` and receives the text. When the server reads
  replies aloud, OpenBot sends the text of each reply that it reads, the chosen model and the voice to
  `/v1/audio/speech` and receives the audio. Nothing else is sent: no conversation, file or agent
  instruction. The server handles the audio and the text under the policy of the person who runs it.
  The address and the choices are saved in `voice-server.json` in the application data folder;
- the user sets up a voice server in **Settings → Voice** of the phone app. The phone sends the same
  requests as above directly to that address, not through a server of OpenBot. For dictation it keeps
  the recording in memory, writes it as a WAV file to the app's cache folder only while the request
  runs, and deletes it after. The address and the choices are saved in the phone's keychain, and the
  API key in a separate keychain entry. **Remove voice server** deletes both;
- the user turns on Read replies aloud, starts a voice conversation for the first time, starts
  reading a text selection, or presses Download in the Spoken replies section of
  **Settings → Voice**. If necessary, OpenBot downloads the Supertonic 3 voice
  model that it pins from `huggingface.co`, checks its size and SHA-256, and keeps it in `runtimes`
  in the application data folder. The request carries no user data. When Supertonic reads a reply
  aloud, the text and its audio stay on the computer. The setting and the chosen voice are saved in
  `speech-preference.json` in the same folder. When the user selects an ElevenLabs model (Flash
  v2.5, Multilingual v2 or Eleven v3) or xAI Text to Speech as the spoken replies model, OpenBot
  sends the text of each reply that it reads, the chosen model, the voice and the speech language to
  `api.elevenlabs.io` or `api.x.ai` with the user's own API key, and receives the audio. Listen
  sends a short sample text. Nothing else is sent: no conversation, file or agent instruction. The
  provider handles the text and the audio under its own policy and the user's plan.
  When a voice conversation starts, OpenBot can load the agent's existing Codex chat. For an
  agent on a joined server, this request sends only the agent ID to the server.
  In a voice conversation, the spoken reply runs on this
  computer, also for an agent on a remote server. Speech recognition uses the model chosen in
  **Settings → Voice**: a local model runs on this computer, and ElevenLabs or Groq gets the audio as
  described above. A message that the user speaks to an agent on this computer keeps its recording,
  a WebM/Opus file in the message's own transfer folder, so that the user can play it again in the
  chat. The agent, its provider and team members get only the text. A remote server gets only the
  text, as for a typed message, and no recording is kept. Recordings show in the Storage tab of
  **Server Settings**, where the user can delete them, and are part of a data export. A recording is
  deleted with the agent's or channel's data;
- the user turns on Codex live voice in **Settings → Voice** and starts a voice conversation with an agent on
  this computer, with any provider. OpenBot starts a separate Codex App Server process for the
  session. The app window sends a WebRTC offer to it, and it opens a realtime voice session with
  OpenAI through the user's own Codex sign-in: the agent's own Codex account for an agent on Codex,
  else the default Codex sign-in. The microphone audio then goes from this computer to OpenAI, and the
  spoken reply comes back, until the pane closes. OpenAI gets the voice instructions and the agent's
  name. OpenBot does not send the chat history to the voice. The voice can answer simple questions
  directly. These exchanges do not appear in the chat. For work or questions about the user's chat
  or files, the voice sends the request to the agent. The request appears in the chat. The agent's
  provider also gets recent lines from the call as context for the request. The agent's
  text answer then goes to OpenAI to be spoken. OpenBot never reads the Codex credentials. The voice
  transcript is not added to the chat; no recording is kept. OpenAI handles the audio and the text
  under its own policy and the user's ChatGPT plan. The setting is saved in `speech-preference.json`
  in the application data folder. It is off by default;
- a member of a server that this computer hosts starts live voice in an agent's chat from their
  desktop or phone. The member's device sends a WebRTC offer to this computer through the Team API,
  and OpenBot answers it as above, with the Codex sign-in of this computer: the call uses the ChatGPT
  account of the host owner. The microphone audio and the spoken reply then go directly between the
  member's device and OpenAI, not through this computer. Direct answers stay out of the chat.
  Each request that the voice gives to the agent goes into the chat as the member's message. The
  agent's provider gets the request and recent lines from the call. The agent's text answer goes
  to OpenAI to be spoken. Only that member's devices receive the live transcript. OpenBot does not
  save the full transcript. The session stops when the member ends it, closes the app or loses access;
- the user turns on Gemini live voice in **Settings → Voice**, saves a Gemini API key there, and
  starts a voice conversation with an agent on this computer, with any provider. OpenBot sends the key
  to `generativelanguage.googleapis.com` to get a short-lived token for one session, with the model
  `gemini-4-live`, the short relay instructions of OpenBot with the agent's name, and the tool that
  passes a request to the agent. The app window then opens a WebSocket to Google with that token: the
  microphone audio goes from this computer to Google, and the spoken reply and the transcript come back,
  until the pane closes. The key itself stays on this computer, encrypted in `gemini-live-key.json` in
  the application data folder; **Remove** deletes it. Each request that the voice gives to the agent
  goes to the agent's own provider as a text message, as for a typed message, and shows in the chat,
  with the transcript lines since the previous request. The agent's text answer, with saved secrets
  masked, then goes to Google to be spoken. The voice transcript is not added to the chat; no recording
  is kept. Google handles the audio and the text under its own policy and the terms of the user's
  Gemini API key. The setting is saved in `speech-preference.json`. It is off by default;
- an owner or admin saves a Gemini API key for a server in **Server Settings → Agent defaults**, and a member of
  that server starts Gemini live voice from the desktop app or the web client. The server gets the
  token from Google as above, with its own key, and gives only the token to the member's device. The
  microphone audio and the spoken reply then go directly between the member's device and Google, not
  through the server. Each request goes into the chat as the member's message, and the agent's answer
  goes back to the member's device, which gives it to Google to be spoken. The session stops when the
  member ends it, closes the app or loses access;
- you ask for code for a supported public package or the Telegram Bot API and give the version.
  In a direct chat with any provider, the host can retrieve reference text before it sends
  your request to the model. To skip automatic lookup, ask OpenBot to work offline or avoid
  web search in that message. For Codex, automatic lookup also requires live web search.
  For other providers, the host does not check the provider's search settings.
  The host requests the public package and version from `registry.npmjs.org` or the current
  reference page from `core.telegram.org`. For Octokit, the host also requests public version
  and dependency metadata from the npm registry to find the matching API declarations.
  The host selects excerpts and sends them to the agent's model. The registry and Telegram
  do not receive the chat text, code, attachments or credentials;
- an agent uses the `openbot.web_search` tool. Only agents on a provider with no web search tool of
  its own get it. OpenBot starts a separate Codex App Server process, which sends the agent's question
  to OpenAI through the default Codex sign-in of this computer. OpenAI searches the web and returns a
  short answer with source URLs to the agent. Only the question and short OpenBot instructions go to
  OpenAI, not the agent's chat, files or instructions, and not the agent's own provider account.
  OpenAI handles the question under its own policy and the user's ChatGPT plan;
- an agent uses the `openbot.read_video` tool on a video link. The first time, OpenBot downloads the
  yt-dlp release that it pins from `github.com`, checks its SHA-256, and keeps it in `runtimes` in the
  application data folder. yt-dlp then requests the video page and the video file from the site of the
  link, as a browser does, with no cookies or sign-in. The file goes to a temporary folder on this
  computer and is deleted after the read. A hidden OpenBot window takes still frames and the sound on
  this computer. Only a speech recognition model that the user set up in **Settings → Voice**
  transcribes the sound: a local model keeps it on this computer, and Groq or a voice server gets the
  sound in parts of 60 seconds as described for dictation. The agent gets the title, the author, the
  counts, the description, the transcript and the frames;
- the user connects Bitwarden. OpenBot runs the installed `bw` CLI to sync with the server already
  configured in that CLI, including a self-hosted server. It syncs before listing or filling logins.
  These calls send no OpenBot conversations, files, or agent instructions to Bitwarden. For a
  joined server's connection, the server's own `bw` signs in to the server address that the admin
  entered with the API key, and unlocks with the master password on that server. When that server has
  no `bw`, it downloads the Bitwarden CLI release that OpenBot pins from `github.com`, checks its
  SHA-256, and keeps it in `provider-state/bitwarden-cli` in its application data folder. That
  download carries no user data;
- the user connects 1Password. Connect runs the user's own 1Password CLI (`op`) on this computer to
  create the vault "Shared with OpenBot" and a service account that can read only it. OpenBot then
  reads that vault from 1Password's servers with the token: the vault names, the login titles and
  web addresses, and, when an agent signs in to a site, that login's username and password or code.
  Nothing about the user's agents, conversations or files is sent to 1Password;
- the user connects GitHub in Server settings. OpenBot asks `github.com` for a sign-in code and a
  token, renews the token, and reads the account name and the repositories of the OpenBot GitHub App
  from `api.github.com`. The GitHub page in Server settings loads the account picture from the
  address that GitHub gives, on GitHub's image host. Agents then reach the
  GitHub MCP server at `api.githubcopilot.com` and GitHub itself through `gh` and `git`, with that
  token. With more than one connected account, `git` and the GitHub MCP server use the token of the
  account that can reach the repository, and `gh` uses the token of the first account. So that GitHub shows the OpenBot app as the author of an agent's work, OpenBot sends
  the token of each connected account to the central account service (`api.openbot.run`) about once an hour, and when you open the
  repository list. The service uses it
  only to ask GitHub which repositories you can push to, and gets back short-lived installation
  tokens for those repositories. When you open the repository list, the service also gives the names
  of the public repositories where the OpenBot GitHub App is installed on your own account or on an
  account where you can already reach a repository, so the list shows public repositories that you
  can read but have no own access to. It does not store or log either token, and it gets no chats, files
  or commands. So that each call needs less work, the service keeps GitHub's last answer about your
  installations and repositories in the Cloudflare cache for at most 8 hours. The copy is encrypted
  with a key that comes from your GitHub token, and the service does not keep that token, so it can
  open the copy only during a call that you make. GitHub still checks your token and your access on
  each call, and the copy is used only when GitHub says that the answer did not change. Agents reach the GitHub MCP server through a local server on `127.0.0.1`, which adds
  the right token to each call;
- the user approves a bug report or a feature idea that an agent wrote. Before the card, OpenBot
  sends the title to the central account service (`api.openbot.run`) with the account session, and the
  service searches GitHub for similar titles in issues from the OpenBot GitHub App. It checks open
  issues and issues marked complete in the last 30 days. The service does not store or log the title. The
  agent can then propose a comment on an open issue. OpenBot shows the title and
  the agent's text first (what happened and the steps, or what the user wants and why). It then sends the text to the central account
  service with the account session: that text, the agent's choice of the form's
  area, severity, frequency or occurrence count and whether the feature worked before, or the request type, when known,
  where the user saw the problem, the OpenBot version, the operating system and processor architecture, whether
  the agent runs in the desktop app, on a server or on a hosted server, and the agent's provider, CLI
  version, model and reasoning effort. In a user chat, the agent can get counts of delayed or
  failed deliveries and failed replies from the last hour. A bug report can include up to 5 lines
  from that hour. These can contain counts for the affected area and related tool errors, including
  the number of failures and whether a later call succeeded. They exclude shell commands.
  The card shows the errors. OpenBot removes known secrets from the text and the errors before it shows them. A bug
  report about the phone app also has the phone's system, app version, device, network with the name
  of its VPN, and support log lines,
  which the phone adds when the user sends the report there (see
  [bug reports about the phone app](#bug-reports-about-the-phone-app)); the service refuses such a
  report without them. The service opens it as a public
  issue, or a comment on the issue that the agent chose, in the
  `openbot-hub/openbot` repository on GitHub, as the OpenBot GitHub App, so the issue does not show
  the account. The service does not store or log the text. It adds a hidden owner mark to the end of
  the text: a random value and a keyed hash of that value and the account ID. The mark does not name
  the account, and the service stores nothing for it. When the user opens or uses the original
  chat, OpenBot can send the issue number with the account session to check for a question.
  It checks recent reports for up to 14 days. The service verifies the owner mark on the issue
  or a comment. For a request from a GitHub organization member or owner, it returns only a
  comment ID and a question category. OpenBot shows a standard question in the chat. Each
  reply to GitHub needs separate approval. When the user removes the report (Fix or remove on the
  thank-you card, or the agent's `withdraw_feedback` after the user approves), OpenBot sends the issue
  number with the account session. The service checks the mark, then deletes a comment, or moves an
  issue with its edit history to a private repository that only the OpenBot team can read. For the limit of a few issues each minute and
  10 each day, it counts the issues of each account; D1 keeps the account ID, the UTC day and the
  count, and deletes the earlier days of an account when the account sends again, or when the account
  is deleted. For a new issue, when the user is not signed in or the send fails, OpenBot gives a link to the GitHub
  form with the same text instead. Opening the link does not send the form. For a report about the
  phone app, the link is to the form for the phone app, with the phone's system, app version and
  device when the phone sent them, and never with log lines;
- the user connects Link in Server settings › Vault. OpenBot asks `login.link.com` for a sign-in
  code and a token, with the label "OpenBot on" and this computer's name, which Link shows in its list
  of connected apps. OpenBot renews and revokes the token there, and reads the account email from
  `api.link.com`. When an agent pays with Link, OpenBot reads the payment methods of the account
  from `api.link.com` and sends a payment request: the method ID, the amount and currency, the
  merchant name and address, and the agent's description of the purchase. Link asks the user to
  approve it, and OpenBot then reads the one-time card from `api.link.com`. Nothing else about the
  user's agents, conversations or files is sent to Link;
- the user sets up the NEAR Intents wallet in Server settings › Vault › Crypto. OpenBot sends the
  owner's passkey public key, the daily budget and the signed owner actions to the NEAR Intents
  Agent API (`api.agentsonintents.com`). When an agent pays, OpenBot sends the recipient, the asset,
  the amount, an idempotency key and the payment grant token. These calls go through the OpenBot
  account service (`api.openbot.run/v1/near/*`), which adds the OpenBot partner key and passes them
  through in transit only. It does not store or log them. It keeps only the wallet ID, the OpenBot
  account or server that owns it, and the time it was made, so that only that owner can use the
  wallet. It also keeps the request ID of each wallet action with its owner and time for 30 days, so
  that only that owner can sign the action or read its status, and a short record for each wallet
  that is being made, which it deletes after 5 minutes. The owner signs on the OpenBot page
  `nearintents.openbot.run/near/sign` in the system browser; the request is in the address fragment, which the
  browser does not send to the server, and the page sends the signature back to OpenBot only. For the
  wallet of a joined server, the owner or an admin signs in the browser of their own computer, and
  that OpenBot app or web client tab passes the signature to the server through the Team API. In the
  web client the page first opens `openbot.run/near/signed`, again with the signature in the address
  fragment only. The
  agent's reason and the domain of a payment stay on this computer. The chat card and the Crypto tab
  load the icon of the payment's domain from that domain (`/favicon.ico`), with no referrer. Nothing
  else about the user's agents, conversations or files is sent to the Agent API;
- an installed build checks GitHub Releases for updates;
- OpenBot checks for new provider CLI releases when it starts, once an hour, and when you select
  `Check for updates`. It asks `api.github.com` for Codex, Kimi, GitHub Copilot, Mistral and Gemini, `registry.npmjs.org` for Claude,
  OpenCode, Kimi and Cline, `x.ai/cli` for Grok, `raw.githubusercontent.com/agentclientprotocol/registry` and
  `downloads.cursor.com` (for the download size) for Cursor, `static.devin.ai` (the manifest, and the
  download size) for Devin, and it reads a list of blocked
  versions and `native-runtime.lock.json` from `raw.githubusercontent.com/openbot-hub/openbot`. These requests contain no account, agent,
  conversation or file data;
- an agent shows a visual reply, an agent checks its page with `html_preview`, or a user opens an
  HTML attachment, shared file or workspace file in the file preview. The page is HTML that the
  agent or the file wrote. It runs its scripts in a sandbox and can load scripts, styles, fonts
  and images from any address, such as a
  CDN. The server that holds those files gets the request and the network address of the computer,
  but no OpenBot cookies. The page cannot read the app, the conversation or other
  files. `html_preview` draws the page in a hidden window that has its own
  session in memory. The web client gets the page through the host connection and runs it in a
  sandboxed `srcdoc` frame with an opaque origin, so the page cannot read the web client's storage
  or its host keys; the browser sends no referrer for its requests. The mobile app runs the
  page in a web view, so the server gets the network address of the phone. On iPhone and iPad the
  web view keeps cookies and storage in memory only; on Android it has no page storage and no
  cookies for the files that the page loads. The page cannot call the app or read its files;
- a user opens an explicitly labeled external support or setup link;
- a Slack workspace is connected. See [Slack connections](#slack-connections);
- a Discord server is connected. See [Discord connections](#discord-connections);
- a Telegram chat is connected. See [Telegram connections](#telegram-connections);
- a WhatsApp number is linked. See [WhatsApp connections](#whatsapp-connections).

## Webhook routines

An administrator can give a routine a webhook trigger. The routine then gets a public URL and a
signing secret. The host stores the trigger and the encrypted secret in its local SQLite database.
The signing secret is encrypted with the operating system's secret storage. It is shown one time.
Management screens do not return saved secrets.

Requests to a webhook routine pass through OpenBot's Signal service to the connected host. Signal
uses the sender's IP address in memory for rate limits. The account service keeps only the route
metadata above. Neither cloud service stores or logs request bodies. The host verifies the request
signature before it accepts the event. If the host is offline, the sender receives an error and
must retry. There is no cloud event queue.

The host keeps a receipt of each request for 7 days, to ignore a repeated delivery. A receipt has
the delivery ID, the event type, the result, and the run ID, but not the request body. The event is
added to the run instruction, which the host stores with the run. Event data can reach the
routine's model provider, as other routine input does.

Change a routine to a schedule, or delete it, to stop its URL. Deleting a routine deletes its
receipts.

An administrator can set a custom webhook domain. The host keeps the domain in a local preference
file and puts it in each webhook URL; it does not send it to OpenBot's cloud services. To check the
domain, the host sends two requests with the body `{}` to `https://<domain>/v1/webhooks/openbot-domain-check`
and reads only the status codes. Requests to a custom domain pass through the user's own proxy before
they reach Signal.

## Workflows

A workflow is a graph of steps that the user draws on a canvas. The host stores each workflow, its
graph, up to 50 earlier versions of the graph, its runs, and the input and output text of each step
in its local SQLite database. A run also keeps a copy of the graph and, for a webhook run, the
request body. Runs stay until the workflow is deleted. Nothing about a workflow goes to the account
service, except the webhook route metadata above.

Product analytics gets the kind of each workflow action (for example create,
run, approve or restore), the kind of the step, the result, the duration and a coarse failure code,
and the outcome, duration and step counts of each run. It never gets a workflow name, step text,
graph, or ID.

- **Agent steps** send their input to the agent as a routine message. The agent's model provider
  gets it, as with other routine input.
- **Model and condition steps** send their input to the provider and model that the step names,
  without tools.
- **Outputs to a messaging place** post the workflow name and the text through that messaging
  connection.
- **Notifications** show the workflow name and at most 200 characters of text, with secrets
  removed, only when notification previews are on.
- **Webhook triggers** work like webhook routines: the same route metadata, Signal path, encrypted
  signing secret, and 7-day receipts without the request body. The host refuses a body of more than
  64,000 characters. The body, marked as data, is the trigger's output and goes to the next steps.
  Remove the trigger, or delete the workflow, to stop its URL.
- **GitHub triggers** receive the events of the OpenBot GitHub App: issues, comments, pull requests,
  reviews and checks. GitHub sends each event to OpenBot's Signal service (`signal.openbot.run`).
  Signal checks GitHub's signature, reads only the installation and repository IDs, and passes the
  event to every computer that watches the repository, in transit only: it does not store or log it.
  When the Signal connection opens, the computer sends the account service the GitHub sign-in of each
  connected account and the repositories that its GitHub triggers watch. The account service asks
  GitHub which of them those sign-ins can see, signs a 5-minute route for those repositories, and stores neither the sign-in nor
  the list. The computer keeps the newest 50 deliveries of each trigger, without the event body: the
  delivery ID, event name, item number, time, and whether it started a run. An event that arrives
  while the computer is offline is lost; the history shows the gap.
- **Discord triggers** start a run from a mention of the OpenBot Discord app. The trigger's output, and
  the run that keeps it, has the message text, the author, and the name, type, size and Discord
  address of each file of the message and of the message that it replies to. These addresses expire
  after about a day.
- **Telegram triggers** start a run from a new conversation in a linked Telegram group: a message that
  mentions the OpenBot bot or replies to it. The trigger's output, and the run that keeps it, has the
  message text, the author's name and Telegram ID, the chat name and ID, and the message ID. It has no
  files. A message that starts a run does not go to the Telegram Orchestrator.
- **Telegram outputs** reply to that message, post in a linked chat, or add one reaction from a fixed
  list, through Signal as other Telegram posts do. The text is redacted.
- **Slack triggers** start a run from a mention of the OpenBot Slack app in a channel. The trigger's
  output, and the run that keeps it, has the message text, the author, the workspace and channel
  names, and the name, type and size of each file of the message. It does not keep the Slack address
  of a file, and a GitHub output does not copy Slack files.
- **Slack outputs** reply in the mention's thread, post in a chosen channel, or add a reaction,
  through the workspace's Slack connection. The text goes to Slack.
- **GitHub outputs** make the change through the OpenBot GitHub App: a comment, a label, a person, a
  review, a close or a new issue. The text goes to GitHub. When a Discord mention started the run, a
  new issue or a comment also keeps those files: the computer downloads each file of up to 25 MB, and
  up to 50 MB for each change, from Discord and commits it to the `openbot-attachments` branch of the target repository,
  under `discord/<message ID>/`. The text links the files there. Everyone who can read the repository
  can read them, also after the issue or the comment is deleted; delete that branch to delete
  them. A file that the computer cannot copy is linked at its Discord address.

Members of a joined server can read, change, and run a workflow when they can see and use each
agent in it (`workflows-v1`). The graph and the step text then go to their computer. Only owners
and administrators see a webhook URL or make a new signing secret.

An image or video step sends its prompt and its input pictures to the provider of its model, as an
agent turn does, and keeps the result on the computer that runs the workflow. A picture that a member
uploads to an asset step goes to that computer and stays in its Library.

A step with a Sunra model uses the Sunra sign-in of that computer's Apps. The computer sends the
prompt, the model, the size settings and the input pictures to Sunra's MCP server (`mcp.sunra.ai`):
it puts each input picture in Sunra's upload storage first, then asks Sunra to make the file, and
downloads the result only from Sunra's file hosts. Sunra keeps the file in a project named "OpenBot"
of the signed-in Sunra account, and the credits of that account pay for it. OpenBot does not change
which Sunra account pays. While the Canvas page is open, the computer also asks Sunra for the credits
of that account, with Sunra's `get_balance` tool, which spends no credits. It shows the number only
in the page rail, and each member of a joined server who can use workflows can see it. Sunra's own
privacy policy covers what Sunra keeps.

A step with a Higgsfield model uses the Higgsfield sign-in of that computer's Apps in the same way.
The computer sends the prompt, the model, the size settings and the input pictures to Higgsfield's
MCP server (`mcp.higgsfield.ai`): it puts each input picture in Higgsfield's upload storage first,
then asks Higgsfield to make the file, and downloads the result only from Higgsfield's file hosts.
Higgsfield keeps the file in the history of the signed-in Higgsfield account, and the credits of that
account pay for it. OpenBot never spends an unlimited-generation allowance of that account. While the
Canvas page is open, the computer also asks Higgsfield for the credits of that account, with
Higgsfield's `balance` tool, which spends no credits. It shows the number only in the page rail, and
each member of a joined server who can use workflows can see it. Higgsfield's own privacy policy
covers what Higgsfield keeps.

A step with an OpenBot model uses OpenBot credits. When the computer is signed in to an OpenBot
account, the credits of that account pay; a server pays with its own credits. The computer sends the
prompt, the model, the size settings and the input pictures to the account service
(`openbot.run`). The account service holds the credits, sends the same values through OpenBot's
media gateway service, which runs on Cloudflare too, to a media generation processor, and returns the
result file to the computer, which keeps it. A processor can keep the input pictures for up to three
days so that it can read them. The account service and the media gateway pass the prompt, the
pictures and the file through in transit only: they do not store or log them. The account service
keeps only the hold record above. A failed or refused generation spends no credits. A stop does not
cancel a generation that was sent: when the run stops or the app closes, the job continues, and the
computer gets the file when the job ends or at its next start. While the Canvas page is open, the computer also asks the account service for the OpenBot models, their
prices in credits and the credit balance. Each member of a joined server who can use workflows can
see them.

An agent can make an image or a video with OpenBot credits through its `generate_image` and
`generate_video` tools, and it can ask for the OpenBot models and their prices with
`list_media_models`. The computer that runs the agent sends the prompt, the model, the size settings
and the input pictures that the agent names to the account service, in the same way as a workflow
step, and the same rules apply. It pays with the credits of the signed-in account, or a server pays
with its own credits. When the price is more than the approval limit of the server (50 credits by
default, and owners and administrators can change it), the agent asks the user first. The result
file stays in the chat on that computer, and each member who can read the chat can see it.

While the Canvas page is open, the computer also asks Sunra and Higgsfield for their model lists, and
for the price of the model and the settings of an image or video step. A price request sends the
model, the size settings and a fixed sample prompt. It sends no prompt of the user and no picture,
and it spends no credits. Each member of a joined server who can use workflows can see the models and
the prices.

Deleting an agent keeps the workflows and their step history without the agent. Deleting a
workflow deletes its versions, runs, steps, and receipts.

## Slack connections

A workspace member installs the OpenBot Slack app in their workspace from OpenBot on their computer.
The account service exchanges that install with Slack, because the app's secret lives there. It
records which OpenBot computer answers the workspace: the Slack workspace ID, the computer, the
OpenBot account that connected it, and the Slack app and bot user IDs. It keeps no Slack token and no
message. It gives the bot token to the computer encrypted to a key that only that computer has.

Slack sends the workspace's events, which contain the Slack messages in the channels OpenBot is in
and its direct messages, to OpenBot's Signal service (`signal.openbot.run`). Signal checks Slack's
signature and reads only the app ID and the workspace ID, to find the computer, and the type,
channel type, thread and bot ID of the event, and whether it mentions an app by its bot ID, to know
whether it addresses OpenBot. It passes each
request to that computer over its Signal connection, in transit only: it does not store or log the
message. The answers go from the computer to the Slack Web API directly.

- **Stored on the host.** The bot token is encrypted by the operating system's secret storage, like
  provider API keys, and redacted from logs, exports and diagnostics. The database holds the
  workspace name and IDs, which agent is its Slack Orchestrator, and one row per Slack
  thread that an agent answers. The messages of that thread are kept as a conversation of that
  agent, with the Slack display name of each author, and files people send are kept with the agent's
  attachments. The database also holds the short facts about the workspace that its agents save
  (workspace memories); every conversation of that workspace shows them to the agent that answers.
  Disconnect revokes and removes the token and keeps the conversations and the workspace memories;
  deleting an agent removes its conversations and keeps the workspace memories.
- **Read from Slack.** The messages that mention OpenBot, the replies in a thread an agent answers,
  its direct messages, the files in them, the display names of their authors and of the people they
  mention, the names of the channels, earlier messages of a thread as context, and, when an agent
  asks for them, the newest messages of the channel or thread it answers in. OpenBot joins every public channel of the
  workspace, and Slack sends every message of each channel that OpenBot is in; the computer keeps
  only the messages that address OpenBot or continue a conversation.
- **Given to the Slack Orchestrator.** Every new Slack request goes first to the orchestrator agent,
  which runs on its provider like any other agent and passes the work to a teammate with the facts
  it needs.
- **Sent to Slack.** The agents' answers and the files they attach, short status posts ("Working on
  it…", or with the Natural response style the agent's latest progress line, redacted, never its
  thinking), reactions, and approval requests with the command, folder and reason the provider gave,
  redacted. A failed request posts a fixed sentence, never the provider's
  error. Any agent, also in the user's own chat or a routine run, can post text, redacted, and
  files from its workspace or the OpenBot shared directory to a channel that OpenBot is a member of,
  and list those channels' names. A new post can ping a user that it mentions, never a channel,
  `@here`, `@everyone` or a user group.
  In answers, status posts and posts, redacted means that text in a known key format, such as an
  API key, a token or a private key, is removed, and a saved secret that stands alone is removed.
  A saved secret that is part of a word, an email address or a site name is sent as written.
  Approval requests have all known secrets and email addresses removed.

Anyone who can post in the Slack workspace, guests and Slack Connect members included, can give the
agents work. The agents run on the host with the access the user gave them. A hosted server that sleeps starts for a message that addresses OpenBot. Until it connects,
Signal keeps that message in memory for at most 10 minutes, encrypted to a key that only that server
has, so Signal cannot read it; a restart of Signal deletes it.

## Discord connections

A member of a Discord server with the **Manage Server** permission installs the OpenBot Discord app in
that server from OpenBot on their computer. The account service exchanges that install with Discord,
because the app's secret lives there, and revokes the Discord sign-in token that it gets at once. It
records which OpenBot computer answers the Discord server: the Discord server ID, the computer and the
OpenBot account that connected it. It keeps no Discord token and no message.

Discord has one bot token for every server, so only OpenBot's Signal service (`signal.openbot.run`)
holds it. Unlike Slack, both directions go through Signal:

- **To the computer.** Signal keeps the bot's connection to Discord. Discord sends it the messages of
  the channels OpenBot can view. When OpenBot's Signal has the Message Content intent, they include
  the text of every message; otherwise only the messages that mention OpenBot have text. Signal
  passes on only the messages that mention OpenBot or OpenBot's own role in the server, and the
  presses of OpenBot's buttons: the message
  text, the author's ID, name and role IDs in the server, the channel, the addresses of its files, and
  the message it replies to when OpenBot did not write it (with its author, time, and the text, embed
  text and file addresses that Discord gave). The computer downloads the files from Discord directly.
- **From the computer.** The computer sends its posts, edits, reactions, files and name lookups to
  Signal, which makes each call to Discord for it, only in the Discord servers linked to that
  computer. To give context, the computer asks Signal for the earlier messages of a channel after the
  first message of a conversation, for the messages of the 15 minutes before a new conversation,
  and, when an agent asks for them, for the newest messages of the channel it answers in. These
  earlier messages have their embed text and the addresses of their files, and the computer downloads those files from
  Discord directly. With the Message Content intent, these earlier messages have their text and files
  also when they do not mention OpenBot. It also asks for the names of the people that a message
  mentions, and, when the user chooses who can use OpenBot, for the names of the server's roles.

Signal does not store or log a message, a file or a token; it keeps the server and channel names and
IDs in memory to check each call. It answers a direct message to OpenBot with one fixed sentence and
passes nothing on.

- **Stored on the host.** The Discord server's name and ID, which agent is its Discord Orchestrator,
  the IDs and names of the roles allowed to use OpenBot in it, and one row per conversation that an agent answers, kept as a conversation of that agent with the
  Discord display name of each author. Files people send are kept with the agent's attachments.
  Workspace memories are kept as for Slack. Disconnect removes the link and keeps the conversations,
  the workspace memories and the allowed roles; deleting an agent removes its conversations. The
  author's role IDs are checked and not stored.
- **Given to the Discord Orchestrator.** As for Slack.
- **Sent to Discord.** As for Slack: the answers, attached files of at most 10 MB, status posts,
  reactions, and redacted approval requests. A post can ping a user that it mentions, never a role or
  `@everyone`. As for Slack, any agent can
  post redacted text and files from its workspace or the OpenBot shared directory to a channel or
  thread of the server, and list their names through Signal.

Anyone who can post in a channel that OpenBot can view can give the agents work, unless the user
chose roles: then only members with one of those roles can, and OpenBot ignores the others. The agents run on the
host with the access the user gave them. A hosted server that sleeps starts for a message that addresses OpenBot. Until it connects,
Signal keeps that message in memory for at most 10 minutes, encrypted to a key that only that server
has, so Signal cannot read it; a restart of Signal deletes it.

## Telegram connections

One OpenBot Telegram bot serves every user. Its token is only in OpenBot's Signal service
(`signal.openbot.run`); no computer has it. The user connects a chat from OpenBot on their computer:
the account service gives a one-use code, and the browser opens a `t.me` link with it. When the user
adds the bot to a group, or starts a direct chat with it, Telegram sends the code in that chat.
Signal then asks the account service to link the chat to the computer. The account service records
the Telegram chat ID, the bot ID, the computer, the OpenBot account and the time of the link, and a
hash of each code until it is used or expires. It keeps no chat name and no message.

Telegram sends each update of a linked chat, which contains every message of a group or a direct chat
and button presses, to Signal. Signal checks Telegram's secret
header and reads only the chat ID, a link code and the ID of a button press, to find the computer, and
the chat type, the entity types and whether a message replies or is in a thread, to know whether it
can address OpenBot. It
passes each update to that computer over its Signal connection, in transit only: it does not store or
log it. The computer's answers, status posts, reactions and files go to Telegram through Signal,
because only Signal has the token. Signal accepts only a fixed list of Bot API calls, only for the
chats linked to that computer, and returns only message IDs to it. Files go through Signal with
short-lived signed addresses, in transit only.

- **Stored on the host.** The bot ID, the bot username, the chat ID and the chat name are encrypted
  by the operating system's secret storage and redacted from logs, exports and diagnostics. The
  database holds the chat name and IDs, which agent is the Telegram Orchestrator, and one row per
  conversation that an agent answers. The messages of that conversation are kept as a conversation
  of that agent, with the Telegram name of each author, and files people send are kept with the
  agent's attachments. The names of authors are also kept in memory for context, until OpenBot
  quits. The messages of the chat that OpenBot sees, also those that do not address it, are kept in
  the database for 90 days after they arrive, with the names of their files, so that an agent can
  read them after a restart. Workspace memories are kept for each chat, as for Slack.
  Disconnect makes the bot leave the chat, unlinks it, deletes the saved messages and keeps the
  conversations and the workspace memories; deleting an agent removes its conversations.
- **Read from Telegram.** Every message of a linked chat, the files in them, the names of their
  authors and the name of the chat. The OpenBot bot has privacy mode off, because with it on,
  Telegram does not send a plain mention to a bot that is not a group admin. A request starts only
  from a message that mentions the bot, a reply to it, another message of a reply chain that an
  agent answers, or a message of a direct chat. A new conversation in a group can start a workflow
  run instead; see [Workflows](#workflows). The other messages of a group are saved on the
  host as above, and an agent can read the last of them with its history tool, as for Slack.
- **Given to the Telegram Orchestrator.** Every new Telegram request goes first to the orchestrator
  agent, which runs on its provider like any other agent and passes the work to a teammate with the
  facts it needs.
- **Sent to Telegram.** The agents' answers and the files they attach, short status posts ("Working on
  it…", or the redacted progress line, as for Slack), reactions, and approval requests with the command, folder and reason the provider gave,
  redacted. A failed request posts a fixed sentence, never the provider's error. As for Slack, any
  agent can post redacted text and files from its workspace or the OpenBot shared directory to a
  linked chat. An answer or a post can ping a person that it mentions.

Anyone who can post in a linked chat can give the agents work. The agents run on the host with the
access the user gave them. A hosted server that sleeps starts for a message that addresses OpenBot. Until it connects,
Signal keeps that message in memory for at most 10 minutes, encrypted to a key that only that server
has, so Signal cannot read it; a restart of Signal deletes it.

Plugin pages on openbot.run show each listing's own icon. The page asks `openbot.run` for that
picture, and the website fetches it there from the address the plugin catalog holds, so reading a
plugin page does not connect your browser to the plugin developer's servers.

Account usage shown in OpenBot is requested through the local Codex App Server. OpenBot does not send
that usage to its maintainer.

## WhatsApp connections

WhatsApp connects in one of two ways. The default is a WhatsApp agent with an API key. The legacy way
links a number as a device.

### WhatsApp agent (API key)

The user makes an agent in WhatsApp → Settings → Agents, copies its API key into OpenBot, and selects
the OpenBot agent that answers. The computer that runs the agents calls the WhatsApp Agent Platform
(`https://api.whatsapp.com/agent/v1`) of Meta directly. No OpenBot service takes part. Only the person
who made the WhatsApp agent can write to it.

- **Not end-to-end encrypted.** WhatsApp says that the messages of an agent chat are not end-to-end
  encrypted. Meta's servers can read them.
- **Stored on the host.** The API key, the read position of the message list and the WhatsApp ID of
  the owner, in the encrypted credential store, as "Data stored on the OpenBot computer" says. The
  database holds which OpenBot agent answers and one row per conversation, as for other chats. The
  messages are kept as a conversation of that agent, and files that the owner sends are kept with the
  agent's attachments. The last 200 messages of the chat and the owner's name are kept in memory until
  OpenBot quits. Disconnect deletes the key and keeps the conversations and the agent.
- **Read from WhatsApp.** OpenBot asks WhatsApp for new messages of the agent chat with a long poll. On
  the first connect it starts at the newest message, so it does not answer older messages. It answers
  messages up to one day old. Files are downloaded with the key, up to 16 MB each.
- **Sent to WhatsApp.** The agent's answers and the files it attaches, read marks with a typing
  indicator, and approval requests with the command, folder and reason the provider gave, redacted.
  Any agent can post redacted text and files to the owner's agent chat.
- **Managed from another computer.** An owner or admin of a joined server can connect and disconnect
  the host's WhatsApp agents from their own computer or the browser client. The client sends the key
  to the host once, over the encrypted connection of the server. The host never sends the key back.

### Linked device (legacy)

A WhatsApp number links as a device of the computer that runs the agents, as WhatsApp Web does. The
computer connects directly to WhatsApp's servers. No OpenBot service takes part: the account service
and Signal do not know the number, the link or any message, and Meta gets no OpenBot business account.
To link, the user scans a QR code that OpenBot shows, or types a pairing code on the phone. Before each
connection, OpenBot asks `web.whatsapp.com` for the current WhatsApp Web version, as a browser does.
OpenBot uses an unofficial client (a modified copy of the open-source Baileys library), so WhatsApp can
restrict or block a number that it sees as automated.

- **Stored on the host.** The device's keys, its Signal sessions, the messages that OpenBot sent in the
  last day (WhatsApp asks for them again when a phone could not decrypt one), the last 30 minutes of
  received messages that the agents took (so a crash does not lose them), and the reply chains of the
  last 7 days are in `<userData>/whatsapp/`. The reply chains include the sender ID of each group
  request so OpenBot can remove a reaction after a restart. Every value is encrypted with a random key that the
  operating system's secret storage keeps, and the file is readable only by the user. The host keeps
  the private delivery setting and notice language with the encrypted credentials of each number.
  The local status file keeps custom status messages for each connection. The server owner and
  administrators can read and change these settings. The database
  holds the number, a masked name, which agent is the WhatsApp Orchestrator, the contacts and groups
  that the owner allowed, and one row per conversation that an agent answers. The messages of that
  conversation are kept as a conversation of that agent, and files people send are kept with the
  agent's attachments. The messages of the allowed chats that OpenBot sees, also those that do not
  mention the number, are kept in the database for 90 days after they arrive, so that an agent can
  read and search them. The files of these messages are downloaded when they arrive, up to 100 MB
  each, to `<userData>/whatsapp/files/`, readable only by the user, and are deleted with their
  message. The copies of one number use at most 2 GB: when they use more, the copies of the oldest
  messages are deleted first, and those messages keep only the names of their files. A message that
  its author deletes for everyone is deleted with its files, and a changed message keeps the new text. Names are kept in memory until OpenBot quits. Pairing requests are kept in memory for at
  most an hour. Disconnect logs the device out (when OpenBot is connected), deletes its keys, the saved
  messages and their files, and keeps the conversations, the workspace memories and the allowed
  senders.
- **Read from WhatsApp.** WhatsApp gives a linked device every message of the account. OpenBot reads
  only the owner's own "Message yourself" chat, direct messages of the contacts the owner allowed, and
  the groups the owner allowed, where a request starts only from a mention of the number or a reply in
  a conversation that an agent answers. Every other chat is dropped when it arrives and is not stored.
  When a device links, WhatsApp sends it a first part of the account's history; OpenBot keeps from it
  only contact names and the phone forms of contacts, in memory, and drops the messages. It does not
  ask WhatsApp for the full or recent history.
- **Given to the WhatsApp Orchestrator.** Every new WhatsApp request goes first to the orchestrator
  agent, which runs on its provider like any other agent and passes the work to a teammate with the
  facts it needs.
- **Managed from another computer.** An owner or admin of a joined server can link and manage the
  host's numbers from their own computer or the browser client. The host sends that client the QR code
  or pairing code of a link, the numbers and their names, the allowed contacts and groups, the pairing
  requests that wait, and the list of the number's groups, over the encrypted connection of the
  server. The QR code holds the one-use secret of that link. The stored keys of the device do not
  leave the host.
- **Sent to WhatsApp.** The agents' answers and the files they attach, short status posts, reactions,
  and approval requests with the command, folder and reason the provider gave, redacted. On a number
  used only by OpenBot, a person whom the owner did not allow gets one message with a pairing code.
  On the owner's personal number, OpenBot never writes to anyone else first. Any agent can post
  redacted text and files from its workspace or the OpenBot shared directory to the allowed chats.
  An answer or a post can ping a person that it mentions. With private group failure notices on,
  OpenBot sends the notice, the group name and the failure time to the linked number's “Message
  yourself” chat. The notice does not quote the group message. A custom notice also applies to
  direct chats that get failure notices. OpenBot marks the message ID of a failure notice so that
  another OpenBot host can ignore the notice.

Anyone whom the owner allowed can give the agents work. The agents run on the host with the access
the user gave them. A hosted server that sleeps does not start for a WhatsApp message; WhatsApp keeps
the message until the server connects again.

## Email accounts

The Email page connects to standard IMAP and SMTP mail accounts, such as Private Email, Gmail with an
app password, iCloud, Yahoo, Fastmail and the mail server of a company domain. An owner or admin adds
the mailbox; on a joined server every member of the server reads and sends the mail of its mailboxes,
as a shared team inbox.

- **Stored on the host.** The account settings and the encrypted password, as "Data stored on the
  OpenBot computer" says, and the names and colors of tags and the sender rules. To open the page and
  conversations at once, OpenBot keeps an encrypted copy of the first page of the mail lists and of
  recently opened and the newest inbox conversations, without attachment files. Remove mailbox and
  turning Email off delete it. The mail server stays the source of the mail.
- **Stored on the mail server.** Tags are IMAP keywords on the messages, sent mail is saved in the Sent
  folder when the server does not do it itself, and moves, archive, trash, read and star changes are
  changes of the messages on the server.
- **Clean up dictation.** When you turn it on in the composer gear menu, the text that you dictate
  goes, after the recording stops, to the model provider that you chose there (or to the default
  provider of the computer that runs OpenBot) with a request to clean it up. Only the dictated part
  goes; typed text and the mail in the thread do not. It is off by default.
- **Reply suggestions.** Only when you press the wand button in a reply, or ask it for a new reply,
  the newest 12 messages of that thread, your name and address, the text in the reply field and the
  instruction that you write go to the model provider that you chose in the composer gear menu (or to
  the default provider of the computer that runs OpenBot), with a request to write replies. Nothing
  goes before you press the button.
- **Sender pictures.** When a sender's address is the email of a server member, the mail list shows
  that member's OpenBot avatar. While "Load remote content in chats" is on, the device that shows the
  list also asks the main site of a sender's domain for its icon (`/apple-touch-icon.png`, then
  `/favicon.ico`), with no referrer, so that site can learn that someone on that network shows mail
  from it. For `news.example.com` it asks `example.com` only, so a sender cannot give each recipient
  a different host. The request carries no address and no message. Shared mail domains such as `gmail.com`
  and `outlook.com`, IP addresses and local network names are not asked. While the setting is off,
  the list shows initials only.
- **Pictures in HTML mail.** OpenBot shows HTML mail with no scripts and does not load its remote
  pictures, so a sender cannot learn when you read it. Only when you press "Show pictures" on a
  message does the device that shows it load that message's pictures from the sender's servers, over
  HTTPS and with no referrer. Pictures that are inside the mail come from the mail server.
- **Workflows.** An owner or admin can add a workflow that starts on new mail in a mailbox. OpenBot
  then reads the sender, the subject, the text and whether it has files, of each new email that
  matches the trigger, keeps them in the run of that workflow on the host, and gives them to the next steps. When
  a next step is an agent or a model, they go to that step's provider. An email output of a workflow
  sends mail, or saves a draft, through the mail server of the mailbox that it names.
- **Agents.** An agent of the server can list, search and read the mail of its mailboxes, change it
  (read, star, tag, archive, move, trash), change its folders, tags, sorting rules, signatures and templates, and write mail. The mail that the agent reads goes to that agent's model provider, which can keep it in
  its session history; known secrets are removed first. Attachments are saved in the agent's
  workspace on the host only when the agent asks for them. An agent sends mail only after a person
  presses Send on the email in the chat; otherwise it saves a draft on the mail server. The email
  tools do not work in an external chat (Slack, Telegram, Discord) or for a message from one.
- **Not sent elsewhere.** Apart from dictation cleanup, reply suggestions, the workflow steps that
  an owner or admin adds and the mail that an agent reads, OpenBot sends no mail content to its
  account service, to Signal, to a provider or to analytics. On a joined server, the mail goes from
  the server to the member's app over the encrypted Team API connection.

## Agent access

Agents currently use `danger-full-access` with `approvalPolicy: never`. They can read and modify local
files, run programs, use the network, and control the embedded browser without an OpenBot confirmation
dialog. This is an explicit product behavior, not a host security boundary. Keep backups and do not
give an agent a task you would not allow a local command-line tool to perform.

On first launch, OpenBot explains this access and does not start the agent services until you
explicitly accept it. The acceptance record stays in OpenBot's local application-support directory.

You can turn on **Read selected text aloud** in **Settings → Keyboard**. It is off by default.
When this setting is on, OpenBot checks for changes to the selection in the active app.
It uses the selection position, the active window and input activity to place a **Read aloud**
button. It does not record the keys you press. On Linux with X11, it checks for text formats
in the primary selection. OpenBot saves the reader shortcut, speed and voice on this
computer. These choices apply only to selected text.

Only when you click **Read aloud** or press the shortcut does OpenBot request the text.
It uses macOS Accessibility, Windows UI Automation or the Linux primary selection. OpenBot
does not change your clipboard. Only Supertonic 3 on this computer reads the text, even if you
use a cloud voice or a voice server for chat. If the model is missing, OpenBot downloads it
from `huggingface.co`. The download request contains no selected text. OpenBot does not save
the selection or audio, add it to a chat, or send it to an agent, a server, or a speech
provider. Click **Stop reading** or press the shortcut again to stop.

When you start **Ask about the screen**, the desktop app takes one picture of the display under
the pointer. It finds highlights on your computer. The picture stays in memory while you select
an area. If you cancel or switch to another app before you send, OpenBot discards the picture.
If the selection loses focus, OpenBot keeps the question text in memory for up to 60 seconds. It can restore the
text when you start a new selection for the same agent on the same server. Cancel clears the text.

When you send the question, OpenBot attaches only the selected area to the agent’s main chat.
If you switch apps after you press Send, the upload continues in the background.
It draws all marks into the image. **Hide details** replaces the covered pixels with solid black.
A highlight leaves the text visible. Check the selection for sensitive information before you send it.
The host of the chat stores the attachment. The agent’s provider can receive it. On a joined server,
the picture comes from your computer and the selected area goes to that server.

Computer Use is provided by `cua-driver`, a local binary that OpenBot ships and starts as its own
child process. It starts only when you open the Computer Use panel or an agent uses the function, and
it stops when OpenBot stops. Because OpenBot starts it directly, macOS attributes the Screen Recording
and Accessibility grants to OpenBot, and macOS keeps control of the prompts. Windows and Linux ask for
no such grant. Screen contents and accessibility trees that an agent reads through the driver go to
that agent's provider, the same as any other message content.

**Use signed-in browser profiles** in Settings > Computer Use is on by default.
All agents with Computer Use on this computer can use your open Chrome profiles and other
supported browsers. This includes agents you let control this computer from a joined server.
The driver can enable remote debugging and approve the connection in Chrome. An agent can read
private pages and act with your signed-in accounts. Page content the agent reads goes to its
provider. OpenBot does not copy the profile into its own browser. Turn the switch off to close
the driver's connections and prevent new profile connections. This does not sign you out of Chrome.

The driver is third-party software with its own product analytics, which its vendor turns on by
default and which are not OpenBot's. They would send the driver version, the operating system, a
random installation identifier, and a bucketed record of each tool call to that vendor. They never
send screen contents, window or application names, typed text, or the content of a tool result.

On its own the driver also asks GitHub for a newer release each time it starts.

**OpenBot stops both calls, always.** Every copy of the driver OpenBot starts gets
`CUA_DRIVER_RS_TELEMETRY_ENABLED=0` and `CUA_DRIVER_RS_UPDATE_CHECK=0`, so it sends the vendor
nothing and asks GitHub nothing. OpenBot pins the driver version it packages, so a release check
could only offer you an update OpenBot would refuse. The driver reads the environment before its own
configuration, and OpenBot sets both variables last, so nothing can turn them back on for a driver
OpenBot started. OpenBot writes no file, so a driver you run yourself keeps the settings you gave
it.

Full access also permits that agent to publish, update and delete public hosted sites without
another confirmation. Publishing makes the selected site content publicly accessible. At Workspace
only or Ask first, hosted-site changes require confirmation. Site ownership and source validation still apply.

## Exports

The account menu can export a local ZIP containing agent profiles, conversation snapshots, queues,
and managed message attachments. It intentionally excludes CLI credentials, browser cookies, and
agent workspace files.

The diagnostics export contains application and CLI versions, capability states, aggregate queue
counts, a summary of the local trace: counts, outcomes, and durations for each IPC channel,
turn origin, and failure origin, and the resource summary: the last sample and the memory, CPU,
responsiveness, database statement and crash figures of today and the previous day. It contains no conversations, visited URLs, account email, file
contents, or local file paths.

## Delete local data

Quit OpenBot, then remove the OpenBot folders listed above. Removing
`~/Library/Application Support/OpenBot` also removes the embedded browser's cookies and logins.
Removing `~/OpenBot` removes agent workspaces, transfers, downloads, and the records the agents kept. OpenBot does not delete
`~/.codex` or `~/.claude`; use each CLI's own controls if you also want to remove its local data.

Review folders before deleting them and keep a backup of anything you need.

## Questions

Use [GitHub Discussions](https://github.com/openbot-hub/openbot/discussions) for privacy questions.
Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md), without attaching
credentials, conversations, or unrelated private files.

When you ask OpenBot to generate or revise an agent profile, it sends your setup
prompt, the current profile draft (when present), and available sidebar section
names and identifiers to the selected AI provider through its local CLI. This
request does not include conversation history, saved memories, or workspace files.
The draft is reviewed before OpenBot saves it; generating a draft does not create
an OpenBot conversation or change an existing agent. The provider's own data and
CLI retention policies still apply.

When you change an agent's provider, the new provider receives the chat history with its first
message. That history includes the work steps that the previous provider recorded: commands, the end
of their output, changed file paths, tool names, searches and progress notes. OpenBot removes known
secrets from these steps first. Command output can contain file contents. Reasoning, diffs and
attachment contents are not sent.

Publishing an agent template from the chat makes its instructions, skills, and routines public to
anyone with the link at `openbot.run/agents/<id>`, with your account name as the creator. OpenBot
stops the publish when a text field looks like a secret. Workspace files and memories are not sent.
An owner or admin of a server can also publish, update or unpublish an agent of that server from the
browser client. The host sends the template content and the agent's avatar to that browser for the
preview, and publishes with the account signed in on the host, so that account is the creator.

Marketplace submissions from the desktop app show the publisher’s current account photo publicly on the listing. Account photo updates appear on the listing; removing the account photo removes it from the listing. Private memories and integration credentials are not included.

### OpenCode

OpenBot downloads the OpenCode CLI (the `@opencode/cli` packages) and its license (from the
`opencode-ai` package) from `registry.npmjs.org`, then starts it with `opencode acp`. Prompts, attachments, and tool
results go to that local process. OpenCode can send them to the model provider selected in its
configuration. OpenCode's free models are the default, and they reach OpenCode Go with no account,
so a first OpenCode turn leaves this computer without a sign-in.

An OpenCode agent searches the web with OpenCode's own web search tool. OpenCode sends the search
query, and no other part of the chat, to one of the web search services that it supports, such as
Exa, Firecrawl, Parallel, Tavily or TinyFish. OpenCode 2 asks before its first search; OpenBot gives
the answer "allow" for it, so that an agent in a Slack, Discord, Telegram or WhatsApp chat can search
too. OpenBot does not give this answer when OpenCode already has an answer that you gave, or when
your global OpenCode configuration file or the project's `opencode.json` sets `websearch`. Set
`"websearch": false` in one of them to stop web search.

An OpenCode Go key is optional and unlocks the paid catalog. OpenBot encrypts it with the operating
system's secret storage, writes it to a file that only your user account can read, and passes it
to the local OpenCode process. To show the remaining Go quota in Usage, OpenBot also sends the key
to `opencode.ai/zen/go/v1/usage`; that request contains no conversation, file, or model data, and
the response contains only the used percentage and reset time of each Go limit. OpenBot does not
send that usage to its maintainer. No screen, log, data export, or diagnostics report contains the
key; the data export lists it under `scope.excludes`.

When you saved no key in OpenBot, OpenBot reads the Go quota with the key that the OpenCode CLI
uses: an OpenCode Console connection in OpenCode's database (`opencode.db`), else the Go key. The Go
key is the `opencode-go` key in OpenCode's `auth.json` (or `OPENCODE_AUTH_CONTENT`), or
`OPENCODE_API_KEY` from the environment that started OpenBot when `auth.json` has none. Last, it
uses the `opencode` key in `auth.json`, the key that older OpenCode versions keep only there, unless
that key names a self-hosted Console. OpenBot reads
these from OpenCode's data folder (`$XDG_DATA_HOME/opencode`, or `~/.local/share/opencode`) and sends
the key only to `opencode.ai/zen/go/v1/usage`. When OpenCode rejects a key, OpenBot tries
the next one. OpenBot does not store, log, or show these keys. OpenBot does not copy OpenCode credentials or upload its session
files. OpenCode manages its own login and resume state.

### Gemini

OpenBot downloads Google's Antigravity CLI from its GitHub releases (`github.com`) when you select
Download on the Gemini row. Google's license does not let OpenBot include it in the application. OpenBot
starts the CLI's `acp` server as a local process. Prompts, attachments, and tool results go to that process,
and the server sends them to Google. Connect opens Google's sign-in page in your browser. On this
computer, Sign in saves a Gemini API key instead: OpenBot encrypts it in its existing provider
credential store, gives it to the server as `GEMINI_API_KEY`, and redacts it from logs. The server
sends the key to Google. The server keeps its login and session files in `~/.gemini/antigravity-acp`, or in the same folder of
`$GEMINI_HOME`. OpenBot tells it to keep the Google token in a file there, not in the macOS Keychain. Each Gemini
account that you add after the first keeps them in a folder of its own in OpenBot's data folder, and gets no saved API key;
Remove deletes that folder. Once, when an account still has the token file of the earlier Antigravity server
(`acp_token.json`), OpenBot copies its refresh token into the new token file in the same folder, so you do not
sign in again. The old file stays. The CLI's own log in that folder names your Google account. OpenBot does
not upload these files and does not put them in a diagnostics export. Reconnect and Remove delete the token file but
do not revoke the sign-in at Google; remove Antigravity's access in your Google account to do that. Google's terms
apply: <https://antigravity.google/terms>.
Gemini agents stay on this computer: OpenBot does not show them to team members.

OpenBot does not call Google's internal Code Assist service. For the Usage page it runs the
Antigravity CLI's own `/usage` command, which asks Google for the plan limits of that account. Each run
gets a new temporary home folder with a link to the account's token file, and the folder is deleted
after the run; OpenBot does not read or copy the token. OpenBot reads the server's token file only for
the email of the Google account.

### Cursor

OpenBot downloads the Cursor CLI from `downloads.cursor.com` when you select Download on the Cursor
row. Each provider update check also asks `downloads.cursor.com` for the size of the newest
download, also when you do not use Cursor. OpenBot starts the CLI as a local process. Prompts,
attachments, and tool results go to that process, and the CLI sends them to Cursor. Sign in opens
Cursor's sign-in page in your browser, or the CLI uses `CURSOR_API_KEY` from the environment that
started OpenBot. OpenBot gives that key only to the local CLI, in its environment, and does
not store it. The CLI keeps its login and session files
in `~/.cursor` (on Linux, the login is in `~/.config/cursor`). On macOS the CLI keeps its login in
the login Keychain. OpenBot does not copy or upload these files. Cursor's terms apply:
<https://cursor.com/terms-of-service>. Team members see the host's Cursor agents, as for the other
providers, when their app supports Cursor.

To show the remaining Cursor plan usage in Usage, OpenBot reads the CLI's access token: on macOS
from the Keychain item `cursor-access-token`, else from the CLI's `auth.json`. OpenBot sends the
token only to Cursor (`api2.cursor.sh`, or `CURSOR_API_ENDPOINT` when you set it for the CLI), in
the same usage request that the CLI sends. The request contains no conversation, file, or model
data. OpenBot does not store, log, or send the token or the usage to its maintainer.

A Cursor account after the first is a Cursor API key that you type under Providers › Cursor › Add
account. OpenBot keeps the key encrypted on the OpenBot computer, in the same file as the other
provider API keys, and deletes it when you remove the account. For a joined server, the key goes to
that server's host over the encrypted Team channel and is kept there. To check a key, OpenBot sends
it to Cursor (`api2.cursor.sh`, or `CURSOR_API_ENDPOINT`), in the request with which the CLI signs a
key in, and does not keep the answer. The CLI processes of the agents on that account get the key in
their environment. Those processes keep their sign-in in memory only: they do not read or change the
CLI's own login. OpenBot does not log the key or send it to its maintainer.

### Cline

OpenBot downloads the Cline CLI from `registry.npmjs.org`, and its license file from `github.com`,
when you select Download on the Cline row. OpenBot starts the CLI as a local process. Prompts,
attachments, and tool results go to that process, and the CLI sends them to Cline and to the model
provider you select in Cline. The provider of a free model can use your prompts to train models.
Sign in opens Cline's sign-in page in your browser, or the CLI uses `CLINE_API_KEY` from the
environment that started OpenBot. OpenBot gives that key only to the local CLI, in its environment,
and does not store it. The CLI keeps its login and session files in `~/.cline`, or in `$CLINE_DIR`.
OpenBot does not read, copy, or upload these files. When OpenBot reads the Cline model list, it
also sends `GET https://api.cline.bot/api/v1/ai/cline/recommended-models` to read Cline's free
models, which the CLI does not list. The request has no account, key, or prompt in it, and Cline
sees the IP address of this computer. Cline's terms apply:
<https://cline.bot/tos>. Team members see the host's Cline agents, as
for the other providers, when their app supports Cline.

### Kimi

OpenBot downloads the Kimi Code CLI and its license from `github.com` when you select Download
on the Kimi row. When Kimi is on, OpenBot also downloads updates for its managed copy
automatically. This includes the upgrade from Kimi CLI 1.x to Kimi Code 2.x.
OpenBot starts the CLI as a local process. It gives the CLI your prompts, attachments and tool
results. The CLI sends them to Moonshot AI at `api.kimi.ai` for a global account or `api.kimi.com`
for a mainland China account.
Sign in runs `kimi login`, which opens Kimi's sign-in page in your browser: `auth.kimi.ai` for
Connect, or `auth.kimi.com` when you select the kimi.com (China) item in the row's ⋯ menu.
Kimi Code 2.x keeps its sign-in, device ID, session files and settings in `~/.kimi-code` or
`$KIMI_CODE_HOME`. Kimi CLI 1.x uses `~/.kimi` or `$KIMI_SHARE_DIR`. OpenBot reads the API address
in the old `config.toml` to use the region of the saved sign-in with 1.x.

On the first start of Kimi Code 2.x, OpenBot can copy the saved Kimi sign-in from the 1.x folder
on this computer. It does not replace an existing sign-in. It records that it did this check to
prevent a second copy after sign-out. To open an old chat, OpenBot can run `kimi migrate --run`.
Kimi Code imports the old settings, app connections and session history on this computer.
The old files stay in place. You may need to authorize an app again.

Before it gives a connected app to Kimi, OpenBot can start the configured local server or contact
its configured address to list the tools. This check calls no tool and sends no chat text.
If Kimi CLI 1.x returns no answer, OpenBot checks the end of its local `logs/kimi.log`. If Kimi
Code 2.x returns no answer or a request error, OpenBot checks the end of the session's local
`agents/main/wire.jsonl`.
It reads at most 128 KiB. It uses only an HTTP error code that matches the session and request
time. It does not copy the log text into chats, diagnostics or analytics.

The CLI can send anonymous usage events to Moonshot AI. Kimi CLI 1.x uses
`telemetry-logs.kimi.com`. To disable these events, set `telemetry = false`
in the CLI's `config.toml` or set `KIMI_DISABLE_TELEMETRY=1` in the environment that starts OpenBot.
OpenBot does not change this setting. Moonshot AI's terms for Kimi Code apply. Team members see
the host's Kimi agents when their app supports Kimi.

To show the Kimi Code plan usage in Usage, OpenBot reads the CLI's API address and the name of its
token in `config.toml`, and the CLI's access token in `credentials`: in `~/.kimi` or
`$KIMI_SHARE_DIR` for Kimi CLI 1.x, and in `~/.kimi-code` or `$KIMI_CODE_HOME` for Kimi Code 2.x.
OpenBot sends the token only to Moonshot AI (`api.kimi.ai`, `api.kimi.com`, or `KIMI_CODE_BASE_URL`
when you set it for the CLI), in the same usage request that the CLI's `/usage` command sends. The
request contains no conversation, file, or model data. OpenBot does not store, log, or send the
token or the usage to its maintainer.

### Devin

OpenBot downloads the Devin CLI from `static.devin.ai` when you select Download on the Devin row.
OpenBot starts the CLI as a local process. Prompts, attachments, and tool results go to that
process, and the CLI sends them to Cognition (`app.devin.ai` and `api.devin.ai`). Sign in opens
Devin's sign-in page on `app.devin.ai` in your browser. The CLI keeps its login and session files
in `~/.local/share/devin`, its settings in `~/.config/devin`, and its plans in `~/.devin`, or in the
XDG folders that you set. OpenBot does not read, copy, or upload these files; it reads only the
change time of `credentials.toml`, to see a sign-in. When it starts, the CLI reads feature flags and
sends product analytics events to Cognition. OpenBot does not change these settings. Cognition's
terms for Devin apply. Team members see the host's Devin agents when their app supports Devin.

### GitHub Copilot

OpenBot downloads the GitHub Copilot CLI from GitHub Releases (`github.com/github/copilot-cli`) when
you select Download on the GitHub Copilot row. OpenBot starts the CLI as a local process. Prompts,
attachments, and tool results go to that process, and the CLI sends them to GitHub
(`api.githubcopilot.com` and `api.github.com`). Sign in opens GitHub's sign-in page on `github.com`
in your browser. The CLI keeps its sign-in in the system keychain, and its settings and session
files in `~/.copilot`, or in `$COPILOT_HOME`. OpenBot does not read, copy, or upload them. The CLI
uses `COPILOT_GITHUB_TOKEN`, `GH_TOKEN` or `GITHUB_TOKEN` when OpenBot's environment has one; OpenBot
does not log or export these values. The CLI sends its own usage data to GitHub, and OpenBot does not
change that setting. GitHub's terms for Copilot apply. Team members see the host's Copilot agents
when their app supports GitHub Copilot.

### Mistral

OpenBot downloads Mistral Vibe's ACP server from GitHub Releases (`github.com/mistralai/mistral-vibe`)
when you select Download on the Mistral row. OpenBot starts it as a local process. Prompts,
attachments, and tool results go to that process, and Vibe sends them to Mistral
(`api.mistral.ai`). Vibe also asks Mistral for its model list, your account details, and the
settings that your Mistral organization manages (`console.mistral.ai` and `chat.mistral.ai`). Sign in
opens Mistral's sign-in page in your browser, and Vibe asks Mistral until the sign-in ends. Vibe
keeps the API key of the sign-in in the system keychain, or in `~/.vibe/.env`, and its settings, logs
and session files in `~/.vibe`, or in `$VIBE_HOME`. OpenBot does not read, copy, or upload them. Vibe
uses `MISTRAL_API_KEY` when OpenBot's environment has it; OpenBot does not log or export this value.
OpenBot starts Vibe with its telemetry off (`VIBE_ENABLE_TELEMETRY=false`), so it sends no usage
events, traces or experiment requests, unless your Mistral organization's managed settings turn
telemetry on. OpenBot also turns on Vibe's model catalogue (`VIBE_EXPERIMENTAL_ENABLE_MODEL_CATALOG=true`):
when a session opens, Vibe asks Mistral (`api.mistral.ai`) for the models of your account, with the
same API key, and keeps the list in `model_catalog_cache.json` in `~/.vibe`, or in `$VIBE_HOME`.
Mistral's terms apply. Team members see the host's Mistral agents when their app supports Mistral.

### Hermes

OpenBot does not download Hermes Agent. It starts the `hermes` that you installed, with `hermes acp`,
as a local process. Prompts, attachments, and tool results go to that process, and Hermes sends them
to Nous Portal or to the model provider that you select in Hermes. Sign in runs
`hermes auth add nous`, which opens Nous Portal's sign-in page in your browser. Hermes keeps its
sign-ins, settings, memories, skills and session history in `~/.hermes`, or in `$HERMES_HOME`, and
it can change them during a turn. OpenBot does not read, copy, or upload these files. It reads only
the change time of `auth.json`, `.env` and `config.yaml` in that folder, or in the Hermes profile
that you use, to see that you signed in. Hermes can also use the network
for its own tools and plugins, as you set them up in Hermes. Nous Research's terms apply. Team
members see the host's Hermes agents, as for the other providers, when their app supports Hermes.

### Inception

Inception agents run in the Pi CLI that OpenBot downloads for Pi. On this computer, Sign in on the
Inception row saves an Inception API key. OpenBot encrypts it in its existing provider credential
store, gives it to the local Pi process in its environment, and redacts it from logs. Pi does not
write the key to a file. Prompts, attachments, and tool results go to that process, and Pi sends
them with the key to `api.inceptionlabs.ai`. When OpenBot reads the Mercury model list, Pi does not
contact Inception. Pi keeps its session files in its own folder, as for Pi agents. OpenBot does not
copy or upload these files. Inception's terms apply: <https://www.inceptionlabs.ai/docs/terms-of-use>.
Inception agents stay on this computer: OpenBot does not show them to team members.

### DeepSeek

DeepSeek agents run in the Pi CLI that OpenBot downloads for Pi. On this computer, Connect on the
DeepSeek row saves a DeepSeek API key. OpenBot encrypts it in its existing provider credential
store, gives it to the local Pi process in its environment, and redacts it from logs. Pi does not
write the key to a file. Prompts, attachments, and tool results go to that process, and Pi sends
them with this key to `api.deepseek.com`, also when Pi has its own DeepSeek key. When OpenBot reads
the DeepSeek model list, Pi first refreshes its model catalog, as described in
[Pi, Muse, and ACP registry setup](#pi-muse-and-acp-registry-setup). Pi keeps its
session files in its own folder, as for Pi agents. OpenBot does not copy or upload these files.
DeepSeek's terms apply:
<https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html>.
DeepSeek agents stay on this computer: OpenBot does not show them to team members.

### OpenRouter

OpenRouter agents run in the Pi CLI that OpenBot downloads for Pi. On this computer, Connect on the
OpenRouter row saves an OpenRouter API key. OpenBot encrypts it in its existing provider credential
store, gives it to the local Pi process in its environment, and redacts it from logs. Pi does not
write the key to a file. Prompts, attachments, and tool results go to that process, and Pi sends
them with this key to `openrouter.ai`, also when Pi has its own OpenRouter key. OpenRouter sends the
request to the company that serves the selected model, and that company's terms also apply. When
OpenBot reads the OpenRouter model list, Pi first refreshes its model catalog, as described in
[Pi, Muse, and ACP registry setup](#pi-muse-and-acp-registry-setup). It also asks `openrouter.ai`,
with the key, for the models that the key can use. To show which models have a faster speed, it
reads OpenRouter's public list of zero-data-retention endpoints at most once an hour, with no key
and no user data. When you choose Fast or Ultrafast for an OpenRouter agent, its requests ask
OpenRouter for that speed, which costs more per token. Pi keeps its session files in its own folder, as for Pi agents. OpenBot does not copy or upload these
files. OpenRouter's terms apply: <https://openrouter.ai/terms>. OpenRouter agents stay on this
computer: OpenBot does not show them to team members.

### Local model servers

When Server settings shows the Providers section of this computer, and once on the onboarding
provider step, OpenBot looks
for model servers on this computer. It sends `GET <address>/models` to
`http://127.0.0.1:11434/v1` (Ollama), `http://127.0.0.1:1234/v1` (LM Studio), and each address you
add under Local detection. These requests
contain no key, header, conversation or file data, and OpenBot does not follow a redirect. A found
server is only listed; OpenBot saves nothing until you select Add.

When you add or edit an endpoint, Load models sends the key and headers you typed to that address.
For a saved endpoint, OpenBot sends the stored key and headers only to the same origin as the saved
address. For each saved endpoint that OpenCode runs, with an address that ends in `/v1` and a model
with no saved efforts, OpenBot asks that origin if it is an Ollama server: `GET <origin>/api/version`
when OpenBot starts and when you save an endpoint. At a start, it asks again at most 3 times in the
first 90 seconds while the server does not answer. When the server is Ollama, OpenBot sends
`POST <origin>/api/show` with the model ID for each such model, to learn if the model can reason.
These requests contain the stored key and headers and no conversation or file data. OpenBot does not
follow a redirect and does not save the answers. Local detection can be turned off in Settings. Its switch, addresses, folders and hidden
rows are in `openbot-provider-detection-v1.json` in the app profile.

### Provider variables

An owner or admin can give Claude, Codex and Gemini environment variables on each provider page in
Server settings → Providers. When the variables name another address, such as a proxy like
CLIProxyAPI, the model requests of that provider, with the conversation, attachments and tool results
that they carry, go to that address and not to Anthropic, OpenAI or Google. What that address sends
on is its own choice. Names and plain values are in `openbot-provider-environment-v1.json` in the app
profile. A value marked sensitive is in the encrypted provider key file, goes only to that provider's
processes, and is not in a screen, log, export, or diagnostics report. The commands that agents run
can read the variables.

### Custom agents

A custom agent is an ACP program that you name. OpenBot starts it as a local process, and prompts, attachments, and tool results go to that process. What the program sends
to the network is its own choice. Check agent starts it once in an empty temporary folder, sends
`initialize`, opens one session with no MCP servers to read the agent's models, and stops it.
To find agents, OpenBot looks up the names of known agents on your `PATH` and in the folders you
add under Local detection. It does not start a file that it finds.

The command, arguments, and environment names are in `custom-agents.json` in the app profile. The
environment values are encrypted with the operating system's secret storage, go only to that
process, and are not in a screen, log, data export, or diagnostics report; the data export lists
them under `scope.excludes`. Custom agents stay on this computer: OpenBot does not show them to
team members.

## Shared desktop channels

Channel names, purposes, participating agents, linked conversation references, messages, tasks,
assignment records, history summaries, and human read positions are stored in the host's SQLite
database. All authenticated members of that server can read and use its channels. Agent membership
selects participating agents; it is not a separate human access boundary.

The selected lead's provider receives relevant channel content for routing and history summaries in
separate sessions without work tools. Assigned agents receive the channel purpose, responsibilities,
request, relevant source messages, shared history summary, recent messages, and attachment references.
Agents can retrieve earlier channel messages and other conversations on that server when needed.
Unrelated conversations are not sent automatically. Provider session internals remain internal.
The provider's own data policies apply to content it receives.

Archiving a channel stops its work and retains its transcript. Restore makes the channel available again.
These actions do not remove agents, their memories, or linked conversations. Channel traffic between
desktop clients and a host uses the existing host transport. The account API and Signal service do
not store channel chats or make routing decisions. This feature adds no mobile chat interface.

## Mobile queue drafts

A phone stores the text that you typed in each chat but did not send in a file in its own
application storage, so it can show that text again after the app stops. The file stays on the
phone. Sign-out, session expiry, a change of account and server removal delete it.

A phone stores the text and attachment references of an active queue edit in its secure local
storage, and keeps a copy of each file the edit adds in its own application storage, so it can
recover the edit after navigation or restart. These copies stay on the phone and are removed when
the edit is saved or cancelled. The host keeps the original message and a persistent edit hold
until the edit is saved, cancelled, or the message is deleted.

The desktop editor also keeps its active queue edit, attachment references, and edit identity in
local application storage. This lets it recover the held draft after restart. Neither client
releases the host hold merely because the editor closes or disconnects. The host also preserves
attachment drafts released by edit cancellation or message deletion until they are sent or
discarded. This lets a disconnected desktop recover its saved composer backup after host restart.

## iPhone Live Activity

The iPhone app can show the state of the agents on the Lock Screen and in the Dynamic Island. While
the app runs, the phone makes this view itself from the data that it receives over the encrypted
host connection.

When iOS stops the app in the background, the active host updates the view through Apple Push
Notification service (APNs). For this, the phone gives that host, over the encrypted host
connection, the push token of the Live Activity, a 32-byte secret for that host, its interface
language, and the file names of the agent pictures that it saved on the phone. The phone makes each
host secret from one random phone secret, so one host cannot seal an update or sign a button for
another host. The phone keeps its secret in its secure storage and makes a new one when the user
signs out. The host keeps these values in
memory only, for the session that gave them. It forgets them when the phone removes them, when the
session ends, when the member is removed or disabled, when Apple refuses the token, after 12 hours,
and when the host stops.

Each update contains the text that the view shows: agent names, the current task, the first
sentences of the last reply, a question and its options, or a command that waits for approval. The
host and the phone hide secrets and email addresses in this text, as in notifications. The host seals the update with
keys made from the secret (an HMAC-SHA256 keystream and an HMAC-SHA256 tag) and sends it to the
OpenBot account service, which sends it to Apple. The account service and Apple receive only the
push token, the sealed bytes, the time, the priority, the time when the content becomes out of
date, and, for an update that shows an event that would notify the member, the sound name. They
cannot read the content. The widget on the phone opens it and shows nothing with a
wrong tag. The account service stores nothing from these requests and does not log them. It makes
the Apple request itself. An update with a sound lights up the screen and has "OpenBot" as its
only text, so a host cannot use it to send an ordinary notification. Apple can keep its own delivery logs under its own policy.

The buttons in the view open the app. A button that changes host state, such as Approve or an
answer, has a signature made with a key that only the phone and the host have, so another app
cannot start the action with an `openbot://` link. The app shows the command again before it
approves it.

Settings > Notifications > Live Activities turns this off. The phone then removes its token from the
host.

## Apple Watch app

The Apple Watch app gets your agents in two ways: from the iPhone app on the same Apple ID, through
Apple's WatchConnectivity link between the two devices, and directly from your servers, so that it
works when the iPhone app is in the background or closed.

The watch shows the agents that the chat list of the iPhone app shows: their names, server names,
picture colours and pictures, their state, the number of unread messages, the request or question
that an agent waits on, and the start of the last reply. It also shows the channels of that list:
their names, member agents, the number of unread messages, if an agent works in them, and the start
of the last message with the name of its author. It does not get hidden chats, only their IDs, so
that it does not show them when a server answers it directly. It does not get attachments,
files or the phone's session. The watch keeps the last copy in the storage of the OpenBot watch app,
for the watch face complication and the next time the app opens. It also keeps it when the app lock
of the phone is on. A sign-out on the phone tells the watch to delete its copy, its pictures and its
keys.

For the direct link, the iPhone app gives the watch its own watch session from the OpenBot account
service. It is linked to the phone's session: a sign-out on the phone, or a revoke of the phone in
your connected devices, ends it. The watch makes its own signing key, which does not leave the
watch, and keeps the session token and the public watch keys of your servers in its Keychain.

To reach a server, the watch asks the account service for a ticket for that server, then sends the
request to Signal over HTTPS. The request and the answer are encrypted end to end between the watch
and the server. Signal reads only the ticket (your user ID, the server ID and the watch session ID),
the time and the size, and passes the encrypted request to the server. It does not keep or log the
request, the answer or the ticket. If a hosted server sleeps, a watch request wakes it.

An answer on the watch, such as Allow, Deny, a choice or a dictated message to an agent or a channel, goes to the server on the
direct link, or through the iPhone app, which sends it over its encrypted host connection, as a tap
in the app does. Dictation on the watch uses the dictation of watchOS. Listen reads the reply with the
speech voices of watchOS on the watch.

### Watch widget updates

The watch widgets show the newest state of your agents also when the watch app is closed. For this,
on watchOS 26 and later, the watch gives each server, over the end-to-end encrypted direct link, its
widget push token and the APNs environment (production or development). The server keeps them in
memory only, at most 5 tokens for each member. It forgets a token 12 hours after the watch last gave
it, when Apple refuses the token, when the member is removed or disabled, and when the server stops.

When the state that the watch shows changes, for example when an agent starts to wait for you, a
turn starts or ends, or a reply comes, the server sends the OpenBot account service only the token
and the environment, with its own server credential. The account service sends Apple an empty
"content changed" push, with no agent data, and stores and logs nothing from these requests. watchOS
then reloads the widget, and the widget gets the new state from the server over the direct link.
Apple can keep its own delivery logs under its own policy.

### Wear OS watch updates

A Wear OS watch gets the newest state of your agents in the same way. The watch gives each server,
over the end-to-end encrypted direct link, its Firebase Cloud Messaging push token. To get the token,
the Firebase library on the watch connects to Google. The server keeps the token in memory only, at
most 5 Wear OS tokens for each member, and forgets it as it forgets an Apple Watch token, also when
Google refuses the token.

When the state that the watch shows changes, the server sends the OpenBot account service only the
token and whether an agent starts to wait for you, with its own server credential. The account
service sends Google a data message that has only the word "watch-refresh", with high priority when
an agent starts to wait and normal priority for other changes. It has no agent data, and the account
service stores and logs nothing from these requests. The watch then gets the new state from the
server over the direct link. Google receives the push token and that message, and can keep its own
delivery logs under its own policy.

## iPhone notifications

The iPhone app can show a notification when an agent finishes a task, stops with an error, or needs
an answer, an approval, or a step in the browser, while the app is not on screen. This includes the
side threads of an agent, unless you turn Thread replies off in the app; the phone then tells each
host that choice, and the host keeps it with the other notification choices of the phone. The host does not
send one while the member uses a desktop app or the computer that it runs on. For this, it keeps in
memory the time of the last send, answer or typing of each session, and on its own computer it reads
whether the OpenBot window has focus and how long the computer has had no input. The desktop app also
tells each joined server that shows its events on the desktop, after input, how many seconds ago the
computer last had keyboard or mouse input, in any app. It sends only this number, not what you typed or
which app you used. The host keeps the time in memory only, uses it for 30 seconds only to keep your
phones quiet, and removes it at the next report or when the session ends. A host that sends
notifications to none of your phones says so, and the desktop app then
does not tell it again for 5 minutes. While the phone shows the Live Activity of
that host and the activity shows the event, the host sends no notification. With Play sound on, the
Live Activity update lights up the screen and plays the sound instead. An event that comes while
the app looks on screen stays in the memory of the host for at most 5 minutes, in case iOS suspended
the app before it said that it went away, and then goes as a notification if you did not see it. For this, the phone gives each connected host, over the
encrypted host connection, the Apple push token of the app (none when notifications are off and only
the Live Activity plays the sound), the 32-byte secret for
that host (the one of the Live Activity), its interface language, and the choices of the user: the
events of that server, a mute end, whether the notification shows a preview, and the sound, or none,
and when its Live Activity of that host started. The host
keeps these values in a file that only the user of that computer can read, so it can notify the phone
after a restart. It removes them when the phone removes them, when the member is removed or
disabled, and when the account service or Apple refuses the phone.

Each notification contains the agent name and a short text. With previews on, the text is the first
sentences of the agent reply, the question, or the command or reason of an approval, at most 200
characters, with secrets and email addresses hidden as in desktop notifications. With previews off, it only says what
happened, such as "Finished working.". The host seals the notification with keys made from the
secret, as it seals a Live Activity update, and sends it to the OpenBot account service with the
account session of the phone. The account service sends nothing when that session has ended, when
the device signed out, or when the membership was removed. Otherwise it sends the notification to
Apple with "OpenBot" as its title and a fixed sentence in the language of the app, such as "You
have a new notification. Open OpenBot to see it.", as its text. The account service receives only
the push token, the session ID, the sealed bytes, that sentence, the sound name, and the time. Apple
receives the same values without the session ID. They cannot read the agent name or the text. The
sentence shows the language of the app to them. The account service stores nothing from these requests and does not log them. Apple can
keep its own delivery logs under its own policy.

On the phone, the notification extension of the app opens the notification with keys that the app
keeps in its App Group, and iOS shows the agent name and the text. For main-chat replies with
previews on, the sealed notification can also carry up to 1,500 characters of the redacted reply
(shortened as needed to fit the sealed payload limit), its message ID, and its timestamp. The
notification extension stores the sealed payload in the `push-notification-inbox/` folder of the
App Group (protected until first unlock, at most 20 files) so the app can show the reply as soon as
it opens before the host connection finishes. Opening the app deletes these files, and the app does
not show a file that is older than 24 hours. The extension deletes the files older than 24 hours
when it stores a new one, so a file stays longer only while no new reply notification arrives and
the app is not opened. Sign-out, session expiry, and server removal delete them as well. A
notification that the extension cannot open shows the app name and a fixed sentence that the app
wrote, such as "You have a new notification. Open OpenBot to see it.", so the account service,
Apple, or a host that does not have the keys of the phone cannot make it show its own text. When
the phone has lost both its keys and that sentence, or when iOS stops the extension before it
changes the notification, the phone shows the sentence that came with the notification. A host can
send a notification only to a phone that gave it a push token, and the phone gives the token only
together with its keys, so such a host can already show its own text with the keys. The
extension keeps a copy of that sentence without file protection, so it can show it before the first
unlock after a restart. The copy holds only that sentence, and signing out deletes it. When the
phone cannot open a notification, it keeps the time and the reason (for example "the keys file was
locked") in a small file, and the app moves them into the support log of the phone. That file has no
keys, names or text, and it does not leave the phone unless the user sends the support log. A host
that has the keys can show text only in the name of its own server. Signing out removes the keys
from the phone, asks each connected host to remove the registration, and makes a new phone secret.
A host that does not get the request sends nothing more, because the account service refuses the
ended session.

Notifications only inform: they have no buttons, also on a paired Apple Watch. The app keeps its
sign-in, the keys of the hosts and the server list choices in the iOS keychain with access after the
first unlock since the phone started, on this device only.

Settings > Notifications turns this off, and sets the preview and the sound. The events and the mute
of each server are in the same place and in the server settings.

## Android notifications

The Android app shows a notification for the same events, and in the same conditions, as the iPhone
app. For this, the phone gives each connected host, over the encrypted
host connection, the Firebase Cloud Messaging push token of the app, the 32-byte secret for that
host, its interface language, and the choices of the user: the events of that server, a mute end,
whether the notification shows a preview, and the sound, or none. To get the token, the Firebase
library in the app connects to Google. The app has no Firebase analytics. The host keeps and removes
these values as it does for an iPhone, in the same file, and removes them also when Google refuses
the phone.

The host seals each notification as it seals an iPhone notification, and sends it to the OpenBot
account service with the account session of the phone. The account service checks the session as it
does for an iPhone. Then it sends Google a data message that has only the sealed bytes and the sound
name. The account service receives only the push token, the session ID, the sealed bytes, the sound
name, and the time. Google receives the push token, the sealed bytes, and the sound name. They cannot
read the agent name or the text. The account service stores nothing from these requests and does not
log them. To send, it uses a Firebase service account key, which it keeps as an encrypted secret.
Google can keep its own delivery logs under its own policy.

On the phone, the app opens the notification with keys that it keeps in its private files folder,
and Android shows the agent name and the text. A notification that the app cannot open shows the app
name and the same fixed sentence as on an iPhone, which the app keeps in that folder with the keys.
When the phone has no keys, because it is signed out, it shows nothing. As on an iPhone, the phone
keeps the time and the reason for each notification that it cannot open in a small file and in the
system log of the phone, and the app moves them into the support log. They have no keys, names or
text, and they do not leave the phone unless the user sends the support log. Signing out removes the
keys and that file from the phone and makes a new phone secret, as on an iPhone.
Notifications only inform: they have no buttons.

Settings > Notifications turns this off, and sets the preview and the sound. Android also lists one
notification channel for each sound in the system settings of the app.

## Android Live Updates

The Android app shows the same agent view as the iPhone Live Activity, as an ongoing notification
that Android 16 and later also show in the status bar and on the lock screen (a Live Update). While
the app runs, the phone makes this view itself from the data that it receives over the encrypted
host connection. During a voice conversation, a second ongoing notification shows the agent, the
time and the mute and end buttons; the phone makes it, and it goes to no host.

When the app is in the background or closed, the active host updates the agent view through
Firebase Cloud Messaging. For this, the phone gives that host, over the encrypted host connection,
the Firebase Cloud Messaging push token of the app, the 32-byte secret for that host (the one of
the notifications), its interface language, and the file names of the agent pictures that it saved
on the phone. The host keeps these values in memory only, and forgets them as it does for an
iPhone Live Activity, and also when Google refuses the phone.

Each update contains the same text as an iPhone Live Activity update, and the host hides secrets and
email addresses in it in the same way. The host seals it with keys made from the secret and sends it
to the OpenBot account service with the account session of the phone. The account service checks the
host credential, a limit and the session, as for an Android notification. Then it sends Google a
data message that has only the sealed bytes, the time, the time when the content becomes out of date,
and whether the view ends. The account service and Google cannot read the content. The account
service stores nothing from these requests and does not log them. Google can keep its own delivery
logs under its own policy.

On the phone, the app opens the update with keys that it keeps in its private files folder, with the
agent pictures and the last view. An update that the app cannot open shows that the view is out of
date. An update does not show a view that the user closed. The buttons open the app; a button that
changes host state has a signature, as on an iPhone, and the app shows a command again before it
approves it.

Settings > Notifications > Live updates turns this off. The phone then removes its token from the
host. Signing out removes the view, the pictures and the keys from the phone.

## Phone background refresh

While you are signed in, the phone app reads your servers in the background, so it shows current
agents, chats and channels when you open it. iOS starts this refresh through Background App Refresh,
and Android through its job scheduler, at most once every 15 minutes. The system decides when it
runs, and it can run it less often or not at all. The app refreshes only while it is still in the
memory of the phone.

A refresh uses the same encrypted host connection and the same requests as the app on screen, for at
most 25 seconds. It sends no new data to the hosts, the OpenBot services, Apple or Google. The phone
keeps what it reads in the same encrypted copy that it keeps for an offline start. During a refresh,
the hosts know that the app is not on screen, so they continue to send notifications, and the app does
not mark a chat as read.

On iPhone, Settings > General > Background App Refresh turns this off. Signing out stops it on both
phones.

## Optional macOS Host Manager

An administrator can install a local Host Manager for several native macOS users. It reads only
registered UIDs, process IDs, application versions, restart readiness, timestamps, and health
booleans through separate local status directories. It does not read or back up tenant homes,
workspaces, databases, provider directories, browser data, or conversations. It requests release
metadata and application downloads from the fixed OpenBot GitHub repository; those requests
expose the host's network address to GitHub. It sends no tenant status or tenant content to GitHub.

The separate, optional administrator account-setup command creates new local Standard users and
empty private homes. It saves generated login passwords in a root-only file under
`/private/var/root` for the administrator to retrieve. It does not transmit those credentials or
include them in logs. The installed administrator CLI shows each password once on the controlling terminal after setup,
then removes the recovery file. A failed setup retains that root-only file for administrator recovery.
The administrator controls secure password delivery. Host verification reads home metadata only
and tests cross-user access using harmless temporary files outside tenant homes.

### Remote desktop setup diagnostics

When an authenticated server member checks remote desktop setup, the host sends its computer name,
macOS account name, permission and service results, active session count, and check time to that member.
A live test also sends a temporary four-digit code and mouse and keyboard test results. These results
stay in memory and are not sent to analytics. Screen video uses the existing remote desktop connection.
Permission approval remains in macOS System Settings on the host.

## Secure browser authentication

Passwords, email/SMS codes, and authenticator codes entered in a secure chat card are sent to the
shown HTTPS site for one submission. Connected desktop, mobile and browser clients send the value through
the authenticated Team API to the computer running the browser. The handoff does not add the value
to chat, provider tool arguments, diagnostics, analytics, or a credential store. Input and submission
values are held in memory for the operation; cancellation and submission clear the input.

OpenBot blocks agent browser access while consent is pending. Before entering a submitted value, it
blocks image capture and live browser streams, and stops
and discards the active browser recording before entry. After entry, protection stays until the
browser replaces the document. After a same-page submission, OpenBot clears the filled fields and,
when the value no longer appears in the page title, address, text, field values, or attributes, keeps
the page, so a later login step on the same page stays available. Page code can still hold the
value, so page evaluation and recording stay blocked in that tab and its connected popup or opener
tabs until the page navigates. Otherwise OpenBot loads the current URL as a new
document with a GET request instead. Failed submission or reload requires manual takeover. Recording does not restart
automatically, and the tab's back/forward history is cleared after replacement to prevent restoring
the sensitive document. The destination site receives the value and controls its own processing.
This protection does not isolate credentials from the operating system or agents with unrestricted
machine access. Values pasted into ordinary chat are not covered by secure handoff.

## Error and warning reports

Production desktop, browser app, and mobile clients report safe failure categories to the same
self-hosted OpenPanel service. Reports can include the app version, platform, provider, model,
operation, severity, and a fixed cause code. They also record whether a problem appeared as a
toast, shared alert or chat banner, or native error/warning alert. These reports do not include displayed text,
raw exceptions, stack traces, prompts, messages, file names, paths, commands, or credentials.
A random report ID helps identify repeated delivery attempts; it is not a conversation or file ID.
A reported cause describes the error observed by OpenBot and might not explain its root cause.

Validated reports wait in local files on the host and mobile, or IndexedDB in desktop and browser
clients. Each queue is limited to 1,000 reports, 1 MiB, and seven days. Reports are removed after
OpenPanel accepts them, when they expire, or when the queue reaches its limits. Network failures
can cause retries and duplicate delivery. Queue failures do not block the application.

Reports go also when analytics is off; then they carry the install ID and no account ID.
Turning analytics off or on, or changing accounts, clears pending reports and cancels active sends.
Requests already received by OpenPanel cannot be recalled. Anonymous error reports remain
anonymous. The browser app has its own local analytics setting in account settings, separate
from desktop and mobile. The account link is on by default; a malformed or unreadable setting
keeps it off. Existing OpenPanel retention rules apply after delivery.

### Remote host release checks

When a server administrator checks an OpenBot release, the host requests the public stable
release manifest from GitHub for its operating system and architecture. The request includes no
account data, chats, files, commands, or credentials. GitHub receives the host IP address as part
of the connection. Connected administrators receive the installed version, release version,
check status, and installation method.

### Minimum app version

A packaged desktop app and a server ask the account service for the lowest OpenBot version that it
still supports, 15 seconds after start and then every 6 hours. The request names only the surface
(`desktop` or `host`). It has no account, session, version, chat, file or command; the account
service gets the IP address as part of the connection and stores nothing. The app compares its own
version with the answer on the computer. The phone app sends no new request: the answer of the
feature flag request that it already makes now also has the lowest supported store version.


## Pi, Muse, and ACP registry setup

Pi and Muse run on the host selected for the agent. They receive the conversation input, attached
images, tool definitions, and enabled MCP server configuration needed for a turn. Provider account
files remain under each provider's control. An explicit Meta API key is encrypted in OpenBot's
existing provider credential store. Log in with code for Muse starts a local Muse process, with no
shell, no file writes and no Meta API key, that asks Meta for a code. You confirm the code on Meta's
page, and Muse keeps the account in its own files. Settings responses and settings-change events contain no
provider credentials; the event carries only the agent ID.

ACP registry search fetches the catalog from `cdn.agentclientprotocol.com`; search text is matched
on the host. Installation downloads the selected distribution from its published source. Pi update
checks use `api.github.com`. When OpenBot reads the model list of Pi, DeepSeek or OpenRouter, it runs
`pi update --models`. Pi then gets the current model list of each provider that has a key from
`pi.dev`. This request contains no key and no conversation data. Pi saves the lists in
`models-store.json` in its own folder. Muse update checks use `api.meta.ai`, and manifests and binaries come
from `lookaside.facebook.com`. Download requests reveal the host IP address and requested artifact.
Registry install records remain on the host, separate from conversations and credentials.

An authorized remote administrator can install, update, cancel, or remove a registry runtime on
the host through the encrypted Team connection. Removal does not delete agent configuration,
credentials, or conversations. The existing cloud service does not store those files.
