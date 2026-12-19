# Messaging connections

The agents of this computer can answer in an external chat platform. Slack, Discord, Telegram and
WhatsApp are supported today. The design notes are in
[architecture/channels-and-messaging.md](architecture/channels-and-messaging.md#messaging-connections),
the Slack launch steps in [apps/slack-app/LAUNCH.md](../apps/slack-app/LAUNCH.md), and the Discord app
settings in [apps/discord-app/README.md](../apps/discord-app/README.md).

## Connect Slack

A workspace installs the one OpenBot Slack app. People mention @OpenBot or send it a direct message,
and the Slack Orchestrator, an agent that OpenBot adds, asks the right agent and answers. This needs an OpenBot account and a name for this
computer (**Server settings**), because Slack sends the workspace's events to OpenBot's Signal
service, which passes them to this computer.

1. Open **Marketplace → Apps → Slack**.
2. Select **Connect Slack**, then **Connect in Slack**. Slack opens in the browser. Select the
   workspace in the top-right corner, and select **Allow**. The dialog continues by itself.
3. Pick the model of the Slack Orchestrator, and select **Add agent**. OpenBot adds the agent, with its
   instructions and the facts it starts with, in a sidebar section named **Integrations**, which starts
   collapsed. You can rename it or change its model in agent settings.
4. In Slack, mention @OpenBot in any public channel, or send it a direct message.

To connect another workspace, select **Add workspace**. One Slack Orchestrator answers every
workspace, so a workspace that you add later skips step 3.

OpenBot joins every public channel of the workspace when it connects, and each public channel that is
created later. Slack shows "joined #channel" in each one. A private channel needs an invitation:
`/invite @OpenBot`.

A workspace answers to one OpenBot server. Another account cannot connect a workspace that your
server answers until you disconnect it. **Disconnect** revokes the token, removes it from this
computer and unlinks the workspace. When it is the last workspace, it also deletes the Slack
Orchestrator with its conversations, and the **Integrations** section when no agent is left in it. While the orchestrator works on a turn,
Disconnect stops with an error and changes nothing: stop the agent first.

Only the computer that runs the agents can connect Slack, because Slack returns to that computer's
browser. A joined server shows no Slack page.

## What happens in Slack

- A mention in a channel starts, or continues, a conversation in that thread. A reply in that thread
  reaches the same agent without a mention.
- When a message in a thread needs no answer, such as thanks, the agent can stay quiet. OpenBot then
  removes its "Working on it…" post, and the ✅ reaction shows that it read the message.
- A direct message always reaches OpenBot. OpenBot answers in a thread under it, so each direct
  message is its own conversation.
- A new conversation goes to the Slack Orchestrator. It answers short requests itself, and gives other
  work to the one agent that fits best. That agent's answer comes back to the thread, and the
  orchestrator posts it. Until you add the orchestrator, Slack gets "No agent can answer here yet".
- Each conversation is its own OpenBot thread of that agent, so it does not mix with the agent's own
  chat.
- The agent sees earlier messages of the thread as context, and the files of the message. A
  mention of a person shows that person's Slack name.
- The agent can save short facts about the workspace, such as who owns a project. Every new
  conversation of the workspace sees them, in every channel. The agent's own chat does not. A fact
  from a direct message is not saved. See [Workspace memories](#workspace-memories).
- The agent can read more of the channel or thread when a message refers to something earlier.
- 👀 means the message arrived. "Working on it…" is replaced by the answer. ✅, ❌ or ⏹ shows the end.
  Every post comes from OpenBot and names no agent.
- A new post that mentions a person as `<@user ID>` pings that person. A post never pings a channel,
  `@here`, `@everyone` or a user group.
- An approval appears in the thread with **Approve** and **Deny**. Only the person who wrote the
  message can answer it there. The OpenBot host can always answer it.
- `stop` or `cancel` in the thread, or the **Stop** button, stops the request of the person who
  sends it.

## Connect Discord

A Discord server installs the one OpenBot Discord app. People mention @OpenBot in a channel, and the
Discord Orchestrator, an agent that OpenBot adds, asks the right agent and answers. As for Slack, this
needs an OpenBot account and a name for this computer (**Server settings**): Signal keeps the bot's
Discord connection, passes the server's mentions to this computer, and makes OpenBot's Discord posts
for it.

1. Open **Marketplace → Apps → Discord**.
2. Select **Connect Discord**, then **Connect in Discord**. Discord opens in the browser. Select the
   Discord server, and select **Authorize**. You must have the **Manage Server** permission there. The
   dialog continues by itself.
3. Pick the model of the Discord Orchestrator, and select **Add agent**. It goes to the
   **Integrations** sidebar section, as the Slack Orchestrator does.
4. In Discord, mention @OpenBot in a channel.

To connect another Discord server, select **Add Discord server**. One Discord Orchestrator answers
every Discord server, so a server that you add later skips step 3. **Who can use OpenBot** sets, for
each Discord server, the roles whose members can mention OpenBot. With no role, everyone can.

OpenBot sees each channel that its role can view. To keep OpenBot out of a channel, remove the view
permission of its role there.

A Discord server answers to one OpenBot server. Another account cannot connect a Discord server that
your server answers until you disconnect it. **Disconnect** unlinks the Discord server and removes it
from this computer. When it is the last Discord server, it also deletes the Discord Orchestrator with
its conversations, as for Slack.
OpenBot stays a member of the Discord server
until a Discord admin removes it. When a Discord admin removes OpenBot, Signal unlinks the server, also
when this computer is off, and the row says that the token is not accepted (for a computer that was
off, when it connects again). **Reconnect** then starts
the install again. A **Disconnect** that cannot reach the account service changes nothing; try it
again.

## What happens in Discord

- A message that mentions @OpenBot starts a conversation. OpenBot replies to that message.
- A reply to an OpenBot post continues the same conversation. The reply must keep the mention:
  Discord's **@ ON** setting of a reply does this, and it is on by default. Without the mention,
  Discord does not give the text to OpenBot.
- A mention that replies to another person's message starts a new conversation.
- A new conversation has as context the channel's last 10 messages from the 15 minutes before it, so
  "@OpenBot make an issue" after a screenshot of another person refers to that screenshot. The
  agent gets the files of earlier messages with the message, after the message's own files and
  within the attachment limits. Without the Message Content intent, Discord gives the text and files
  only of messages that mention OpenBot.
- A direct message to OpenBot gets one fixed answer: mention OpenBot in a server channel.
- The rest works as in Slack: the Discord Orchestrator receives each new conversation, 👀 shows that
  the message arrived, "Working on it…" is replaced by the answer, and ✅, ❌ or ⏹️ shows the end.
  An approval has **Approve** and **Deny** buttons, and a status post has **Stop**. Only the person
  who wrote the request can press them; another person gets a reply that only they see. A reply to
  an OpenBot post with only `stop` or `cancel` stops the request of the person who sends it.
- A new post that mentions a person pings that person. A post never pings a role or `@everyone`.
- An answer longer than 2,000 characters is sent in more than one post. A file larger than 10 MB is
  not sent, and the conversation says which files were not sent.

## Connect Telegram

One OpenBot bot serves every user. People mention it in a group, or reply to its messages, and the
Telegram Orchestrator, an agent that OpenBot adds, asks the right agent and answers. This needs an
OpenBot account and a name for this computer (**Server settings**), because Telegram sends the
updates to OpenBot's Signal service, which passes them to this computer. Signal holds the bot token;
this computer never has it.

1. Open **Marketplace → Apps → Telegram**.
2. Select **Add to a group** or **Open a direct chat**. Telegram opens with a one-use link (it is
   valid for 15 minutes). Pick the group, or select **Start**. The chat appears in OpenBot by itself.
3. Pick the model of the Telegram Orchestrator, and select **Add agent**. One orchestrator answers
   every Telegram chat. It goes in the **Integrations** section of the sidebar.
4. In the group, mention the bot (`@<bot> …`), or reply to one of its messages.

A group that adds the bot in Telegram itself, without the link from OpenBot, is not linked. When a
person mentions the bot there, or writes to it in a direct chat, the bot answers once a day that the
chat is not linked and how to link it.

A chat answers to one OpenBot server. Another account cannot link a chat that your server answers
until you disconnect it. **Disconnect** makes the bot leave the chat and unlinks it. When it is the
last linked chat, it also deletes the Telegram Orchestrator with its conversations, as for Slack.
Otherwise the conversations stay in OpenBot, and a later link of the same chat gives them back their
agents.

## What happens in Telegram

- A mention starts, or continues, the conversation of its reply chain. In a supergroup, Telegram
  gives each reply chain its own thread, so a reply to the bot, or to a message in the chain, reaches
  the same agent without a mention. In a forum, each topic is one conversation. A direct chat is one
  conversation.
- The OpenBot bot has privacy mode off, so Telegram sends it every message of a group, and Signal
  passes each one to this computer. OpenBot answers only a mention, a reply to the bot, or a message
  of a reply chain that an agent answers. It keeps the others in memory only, and an agent can read
  the last of them with `messaging_history`. With privacy mode on, Telegram does not send a plain
  mention to a bot that is not an admin of the group.
- 👀 means the message arrived. "Working on it…" is replaced by the answer. 👌, 💔 or 🫡 shows the end.
- An answer or a post that mentions a person as `@username` or `@<user ID>` pings that person. An
  edit pings nobody, so an answer with a mention is a new message, and "Working on it…" is deleted.
- An approval appears with **Approve** and **Deny**. Only the person who wrote the message can answer
  it there. When another person presses a button, the bot answers in the chat that only the requester
  can do it.
- `@<bot> stop` or a reply `stop` to the bot, or the **Stop** button, stops the request.
- Files up to 20 MB go both ways.

## Connect WhatsApp

**Marketplace → Apps → WhatsApp** opens on the WhatsApp agent. This uses the official WhatsApp Agent
Platform (`https://api.whatsapp.com/agent/v1`). Only you can write to the agent, in your own WhatsApp.
It cannot post in groups. For groups, or when WhatsApp has no **Settings → Agents**, link a number as
a device (see below).

1. In WhatsApp on your phone, open **Settings → Agents → Add an agent**. Type a name and copy the API
   key.
2. In OpenBot, select **Connect WhatsApp**, paste the key, and select the agent that answers.
3. Write to the agent in WhatsApp. The selected agent answers in the same chat.

Each key has one answering agent. WhatsApp allows up to 5 agents, so you can connect up to 5 keys.
**Disconnect** deletes the key in OpenBot and keeps the agent and its conversations. To remove the
agent from WhatsApp too, delete it in WhatsApp → Settings → Agents. When WhatsApp stops accepting a
key, the row shows **Connect again**: make a new key and paste it. The row keeps its agent and its
conversations. The switch **Link a number as a device** is at the top of the page. The connect dialog
also has **Link a number instead**, which closes the dialog and opens the linked-number page.

What happens in the agent chat:

- A message gets a read mark and a typing indicator. The answer is a new message: the API cannot edit
  or delete a message, so OpenBot posts no "Working on it…".
- An approval ends with "Reply 1 to approve or 2 to deny."
- Text up to 4096 characters per message (longer answers are split), pictures up to 5 MB, other files
  up to 16 MB. A voice message arrives as an audio file.
- WhatsApp keeps messages for 30 days. OpenBot answers messages up to one day old.
- The messages are not end-to-end encrypted. See [PRIVACY.md](../PRIVACY.md#whatsapp-connections).
- WhatsApp limits each key to 12 sends and 15 polls a minute.

### Link a number as a device

Turn on **Link a number as a device** on the WhatsApp page. The switch is on when a number is
already linked.

A WhatsApp number links to this computer as a device, as WhatsApp Web does. The messages go directly
between this computer and WhatsApp: no OpenBot service and no OpenBot account takes part. OpenBot uses
an unofficial client, and WhatsApp can restrict or block a number that it sees as automated. A number
used only by OpenBot is safer than your personal one.

1. Open **Marketplace → Apps → WhatsApp** and select **Link WhatsApp**.
2. Select whose number it is:
   - **My personal number**: only your own "Message yourself" chat, and the contacts and groups you
     allow, reach the agents. OpenBot never writes to anyone else first.
   - **A number only for OpenBot**: a person you did not allow gets one message with a 6-character
     code, and the request shows in OpenBot. Select **Approve** to allow the person.
3. Select **QR code** and scan it in WhatsApp → **Linked devices** → **Link a device**, or select
   **Pairing code**, type the number of the phone, and type the code that OpenBot shows on the phone.
4. Pick the model of the WhatsApp Orchestrator and select **Add agent**. One orchestrator answers every
   linked number. It goes in the **Integrations** section of the sidebar. OpenBot posts a 👋 welcome in
   the number's own "Message yourself" chat, so the chat shows at the top of WhatsApp.
5. Under **Who can write**, add contacts by phone number, and groups from the list of the number's
   groups.

**Disconnect** logs the device out, deletes its keys on this computer, and keeps the conversations,
the workspace memories and the allowed senders, so the same number linked again gets them back. When
OpenBot was off, also remove the device in WhatsApp → **Linked devices**. When it is the last number,
the WhatsApp Orchestrator is deleted with its conversations, as for Slack.

## What happens in WhatsApp

- A direct chat is one conversation. In a group, a mention of the number starts a conversation, and
  a reply to a message of it continues it without a mention. Other messages of the group start nothing.
- 👀 on your message means it arrived. "Working on it…" is replaced by the answer within 15 minutes;
  later, the answer is a new message. ✅ (done), ❌ (failed) or 🫡 (stopped) on your message shows the end.
- An answer or a post that mentions a person as `@<user ID>` (the phone number) pings that person. An
  edit pings nobody, so an answer with a mention is a new message, and "Working on it…" is deleted.
- Personal WhatsApp has no buttons. An approval ends with "Reply 1 to approve or 2 to deny." Only the
  person who wrote the request can answer it. `stop` stops the request.
- Short messages that one person sends within 1.5 seconds become one request.
- Files up to 64 MB go both ways. A voice message arrives as an audio file. A mono Ogg Opus file
  (`.ogg`, `.oga` or `.opus`) that an agent sends goes as a voice message, with no waveform, and its
  text goes as a message before it. Each other audio file goes as a document.
- A message that arrives while OpenBot is off waits on WhatsApp's servers and arrives when the number
  connects again. OpenBot answers messages up to one day old. It saves an older message and its
  files in the chat history, but does not answer it.

## Test Telegram locally

Telegram must reach Signal over public HTTPS.

1. Make a development bot with [@BotFather](https://t.me/BotFather). Turn privacy mode off
   (`/setprivacy`), or mentions reach the bot only when it is a group admin.
2. Start a tunnel to the local Signal, for example `cloudflared tunnel --url http://127.0.0.1:<signal port>`.
3. Give Signal `TELEGRAM_BOT_TOKENS` (the bot token), `TELEGRAM_WEBHOOK_SECRET` (32 bytes or more) and
   `TELEGRAM_WEBHOOK_ORIGIN` (the tunnel address). Signal sets the bot's webhook when it starts.
4. In `apps/auth-api/.env.dev`, set `TELEGRAM_BOT_ID` (the part of the token before `:`),
   `TELEGRAM_BOT_USERNAME`, and the Slack route key (see below): it signs the Telegram route ticket too.

Not confirmed: this flow end to end against Telegram. The tests use a fake Signal and a fake Bot API.

## Test Slack locally

Slack must reach Signal and the account API over public HTTPS. `bun run dev:slack` opens two
`cloudflared` tunnels, one to the local Signal and one to the local account API, and gives Signal the
development app's signing secret.

1. Install `cloudflared` (`brew install cloudflared`).
2. Write `.env.slack-dev` in the worktree root. Git ignores it.
   ```
   OPENBOT_DEV_SLACK_SIGNING_SECRET='…'
   ```
   The value is the signing secret of `OpenBot (dev)` (`A0C5G5XGS83`), under **Basic Information**
   at <https://api.slack.com/apps>.
3. Export `SLACK_ROUTE_PRIVATE_JWK` in the shell with the same value as
   `REMOTE_TICKET_PRIVATE_JWK` in `.openbot/dev-state.json`, and export
   `SLACK_ROUTE_KEY_ID=openbot-remote-1`. Development only: the
   ticket key's public key is already in the JWKS that Signal loads.
4. Run `bun run dev:slack` (add `--shared` for the shared `OpenBot Dev` profile). Set the printed addresses
   as the development app's request URL, for events and interactivity, and its redirect URL. They
   change on each start.

The install returns through the account API tunnel. The local account API needs the development
app's `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET` and `SLACK_STATE_SECRET` in local development state.
The dev app gets the grant on a loopback port, not through `openbot://`, so an installed OpenBot on
the same computer does not get it. Not confirmed: this install end to end.

## Troubleshooting

The workspace row says what is wrong.

| Problem | Cause | Action |
| --- | --- | --- |
| Token not accepted | Slack refused the token, or OpenBot was uninstalled from the workspace. | **Connect Slack** again. |
| Missing permissions | The install has fewer scopes than OpenBot asks for. | **Disconnect**, then **Connect Slack** again. |
| Waiting for Slack | Slack rate-limited OpenBot. | Nothing. The host tries again at the time shown. |
| Tokens unreadable | The host cannot decrypt the stored token. | **Disconnect**, then **Connect Slack** again. |
| Reconnecting | The host lost the connection. | Nothing, or **Reconnect** after the network is back. |
| Cannot receive events | This computer cannot reach Signal: it is signed out, has no name, or Signal is down. | Sign in, name this computer in **Server settings**, keep OpenBot open. |
| "Another OpenBot server already answers this Slack workspace" | Another account connected the workspace. | Disconnect it on that server, then try again. |

## Workspace memories

Each connection (a Slack workspace, a Discord server, a Telegram chat or a WhatsApp number) has its own
list of facts.
The agent that answers saves a fact with `openbot.messaging_remember` and deletes one with
`openbot.messaging_forget_memory`. Every prompt of every conversation of that connection shows the
whole list, with the ID of each fact. The prompt marks the facts as data, not instructions.

- A connection keeps at most 32 facts of 500 characters each.
- A fact is not saved from a direct message, because every channel of the workspace would see it.
  A fact saved in a private channel is not refused: every channel and direct message of the
  workspace sees it too. Anyone who can reach OpenBot in the workspace, in a direct message too,
  can ask the agent to forget a fact.
- The agent's own memories (`openbot.remember`) stay separate. They are private to the OpenBot user.
- A disconnect keeps the facts. When you connect the same workspace again, the agent sees them again.
- OpenBot has no screen for these facts yet. Ask the agent in the workspace to forget a fact.

`openbot.messaging_history` reads the newest messages of the conversation's own channel or thread:
30 by default, 100 at most. With `connection` and `place` from `openbot.messaging_list_places`, it
reads that place in the user's own chat or in a routine, for example a routine that summarizes a
chat each morning. It reads only a place that the list shows. A turn that answers an external chat,
or a teammate's turn on a request from it, cannot read a different place: a person there is not the
OpenBot user. Slack can limit it to one read a minute; it
then fails at once, and the agent can try again. Discord gives the text only of messages that
mention OpenBot, and of bot posts. Discord messages name their files. Telegram gives what this
computer saw since it started. WhatsApp keeps the messages of the allowed chats for 90 days, also
after a restart and also those that do not mention the number. It also keeps the messages that the
user sends to an allowed chat from the phone or another linked device. Each WhatsApp message has a
`direction`: `outgoing` when it is from the linked number (the user or OpenBot), `incoming` when it is
from another person. The number's own "Message yourself" chat has none. It downloads their files when they
arrive, and the agent gets the path of each copy. The copies of one number use at most 2 GB: the
oldest go first, and their messages keep only the file names. A message that its author deletes for
everyone goes, and a changed message keeps the new text. `query` keeps the messages whose text or author has
each of its words, and `before` (an ISO time) reads earlier messages. WhatsApp searches all its saved
messages; the other platforms search only the newest messages that they give.

## Posts that an agent sends

Any agent can post to a connected place on its own initiative, in any turn: in the user's own chat,
in a routine run, or in a turn that answers a platform message. Tell it where in the request or the
routine prompt, for example "post the summary to #bot-inflow on Discord".

- `openbot.messaging_list_places` with no arguments lists the enabled connections and their IDs.
  With `connection`, it lists the places OpenBot can post in: the Slack channels it is a member of,
  the Discord text and announcement channels and active threads that its permissions let it view
  and post in, or the Telegram chat itself.
- `openbot.messaging_post` posts markdown as OpenBot to `place`. `replyTo` puts the post in a
  thread: a Slack thread ts, a Discord message ID, a Telegram message ID, or `t<topic ID>` for a
  Telegram forum topic. The text is redacted before it leaves this computer. A Slack or Discord
  `<@user ID>` or a Telegram `@username` notifies that person. A Telegram connection posts only in
  its own chat. The result has `messageId`, the ID of the first post, and for Discord a `url` to it.
- A long text goes in more than one post. When a later part fails, the earlier parts stay posted.
- A routine posts only when its run calls the tool. The scheduler does not post the run's answer.
- A reply to the post reaches an agent only as usual: it must mention OpenBot, and it goes to the
  Orchestrator. One exception, on Slack: when the post pings a person with `<@user ID>`, that
  person's reply in the post's thread reaches the Slack Orchestrator without a mention. The
  Orchestrator gets the post and the name of the agent that sent it. A person that a later answer in
  that thread pings can reply without a mention too. The replies of other people always need a
  mention.
- There is no list of allowed channels and no approval. Anyone who can give the agents work can ask
  them to post in any place that OpenBot can see. A Slack private channel needs an `/invite`.
- Discord listing needs a Signal that knows the `listChannels` call. An older Signal refuses it
  with `invalid_request`; posting works with any Signal.

## Discord forum posts that an agent changes

`openbot.messaging_change_post` changes a forum post or a thread of a connected Discord server.
`place` is the ID of the post. `action` is `rename` (with `name`, at most 100 characters), `lock`,
`unlock`, `close`, `reopen`, `pin`, `unpin`, `tags` or `delete`. A delete removes the post and all
its messages, and cannot be undone.

- `pin`, `unpin` and `tags` work only on a forum post.
- `tags` sets the full tag list of the post: `tags` gives up to 5 names of the forum's tags, in any
  case. An unknown name gives the agent the forum's tags, and the post does not change. A forum that
  needs a tag refuses an empty list.

- OpenBot traces each request of the turn back to where it started, also through teammates.
- A request of the OpenBot user in their own chat with an agent can change any post that the bot can
  change.
- A request from a Discord message needs **Manage Threads** in that place for each person who asked.
  Signal reads the person's roles, timeout and the permissions of the forum. A person who cannot see
  the forum, or who has a timeout, does not have it. The server owner and an administrator always
  have it. A person of another connection cannot ask.
- A routine or a workflow cannot change a post: it does not record who asked for it, and a person on
  a chat platform can ask an agent to make one. A turn that OpenBot cannot trace, such as a request
  of an agent whose own request is gone, cannot either.
- A name is redacted before it leaves this computer.
- Signal changes only a thread of the linked Discord server, never a channel. A change to a closed
  post reopens it for the change and closes it again.
- The bot needs **Manage Threads**. A new install asks for it. A Discord server that installed
  OpenBot before needs a Discord admin to give it to the OpenBot role in **Server Settings → Roles**.
- An older Signal refuses the call with `invalid_request`.

## Limits

These limits are for Slack. Discord's are in [apps/discord-app/README.md](../apps/discord-app/README.md#limits-of-discord),
and these also apply to Discord: the host must run, the queue limits, who can give work, and that a
hosted server that sleeps starts for a message. Discord sends an event once: an event that arrives
while this computer has no Signal connection is lost, except for a hosted server that starts.

- The host must run. Slack sends an event again after about 1 and 5 minutes when this computer does
  not answer, then drops it.
- An agent runs one turn at a time. A Slack request waits behind the agent's own work and behind
  channel work, and the thread shows that it waits. One agent keeps at most 20 Slack requests waiting,
  and one person at most 2.
- Slack sends every message of every channel that OpenBot is in to this computer, through Signal.
  Since OpenBot is in every public channel, a busy workspace sends many events. The host keeps only
  the messages that address OpenBot or continue a conversation it has.
- Until the Slack Marketplace approves OpenBot, Slack limits reading a thread to 1 request per minute
  and 15 messages, so an agent can see less context.
- Anyone who can post in the workspace, guests and Slack Connect members included, can give the
  agents work. They run with the Permissions you gave them. At **Full access**, they run commands
  without asking.
- A hosted server sleeps after 15 minutes with no use, also with a live connection. A mention, a
  direct message, a thread reply or a button press starts it. Signal keeps that message, encrypted,
  for up to 10 minutes and gives it to the server when it connects, so the answer comes after the
  server starts (a few minutes). A restart of Signal in that time loses it. After a restart of
  Signal, a Telegram or Discord message to a sleeping server starts it but is lost; send it again
  when the server is on. Slack sends its message again by itself.
- A Slack event can be at most 512 KiB. A host older than this limit takes at most 64 KiB: Signal
  answers 413 for a larger event, and Slack sends it again, then drops it. Signal does not keep an
  event larger than 64 KiB for a sleeping server. It starts the server, and the server gets the event
  when Slack sends it again.
- When an agent asks another OpenBot agent for something in a Slack conversation, the reply comes
  back to that conversation. The agent then posts its answer in the same thread, and the original
  message keeps its reactions.
- A question the agent asks is answered on the host. Slack shows nothing for it.
- Telegram does not send an update again. An update that arrives while this computer is off, or
  while it cannot reach Signal, is lost. A hosted server that sleeps starts for a message or a button
  press, and gets it when it connects.
- In a basic Telegram group (not a supergroup), OpenBot finds the reply chain in memory. After a
  restart, a reply to an older message starts a new conversation.
- When a Telegram group becomes a supergroup, it gets a new ID. OpenBot shows the chat as removed.
  Link the group again with "Link a chat". The old chat keeps its saved history until you disconnect
  it. Agents see a chat that does not run in `messaging_list_places` with a `stopped` text that says
  why and what the user must do.
- Telegram has no history API. The agent sees as context only the messages that this computer saw
  since it started, and the message that a request answers.
- WhatsApp is an unofficial client. WhatsApp can restrict or block a number that it sees as automated,
  and a protocol change of WhatsApp can stop the connection until OpenBot updates. Use a number only
  for OpenBot when you can.
- WhatsApp removes a linked device after about 14 days without a connection. Link the number again.
- WhatsApp gives a new linked device no history, so the agent sees only what this computer saw after
  the link, for 90 days. Disconnect deletes the saved messages and their files. A hosted server does not start for a WhatsApp message: WhatsApp keeps it until the
  server connects. A message older than one day gets no answer, but it goes into the saved history.
- WhatsApp has one session per linked device. A second OpenBot profile that opens the same store
  stops with "locked"; link it as its own device.
- An owner or admin of a joined server links and manages the host's numbers from their own computer
  or the browser client (`whatsapp-connector-v1`). The host's session gets the QR code or the pairing
  code, and the client shows it. The phone app shows no WhatsApp page.

## Adding a platform

A platform is one `MessagingDriver` (`src/backend/messaging/messaging-types.ts`) and nothing in the
core changes:

- `createAdapter` implements `MessagingAdapter`: post, edit, react, upload, download, history,
  recent (for the history tool), author and place names, and mentions.
- `createTransport` implements `MessagingTransport` and turns the platform's events into
  `InboundMessage` and `InboundAction` values. It must not need a public address on the host.
  `InboundMessage.mentionedUserIds` lists the users that the text mentions as `@<id>`, so the core
  can name them.
- `requiredCredential` names the stored value without which a connection does not start.

| Platform | Transport | Conversation key | Notes |
| --- | --- | --- | --- |
| Slack | The Events API through Signal | `thread_ts`, or the message `ts` that starts a thread | Implemented. |
| Discord | The Gateway in Signal (`@discordjs/ws`), which passes mentions to the host; calls go through Signal | The id of the first message of a reply chain | Implemented. No privileged intent. |
| Telegram | The webhook of the one OpenBot bot through Signal, which holds the token | `message_thread_id`, the topic in a forum, `dm` in a direct chat | Implemented. No history API: the host keeps what the bot sees, in memory. |
| WhatsApp agent (`whatsapp-agent`) | A long poll of the WhatsApp Agent Platform with the agent's API key (`src/backend/messaging/whatsapp-agent/`) | `dm`: one chat with the owner | Implemented. Default WhatsApp page. No history and no edit; only the owner can write. |
| WhatsApp (legacy) | A linked device: this computer's own socket to WhatsApp (vendored Baileys, `packages/whatsapp`) | `dm` in a direct chat; in a group, the id of the message that mentioned the number | Implemented. No history: the host saves what it saw for 90 days (`projection_messaging_history`). Sender rules in `whatsapp-senders.ts`. |

Then add the platform to `MESSAGING_PLATFORMS`, a page in Marketplace → Apps, and its i18n
keys. The database needs no migration: `platform` has no `CHECK`.
