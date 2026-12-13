# OpenBot for Obsidian

Chat with an agent in the right sidebar of your vault. You can send a question by itself
or include text from the current Markdown note. You do not need Obsidian Sync, a vault
API plugin, or a copy of the vault on the server.

## Requirements

- Obsidian 1.11.4 or later with WebRTC support.
- An OpenBot account and an OpenBot server with an agent you can use. Hosting and model
  providers can charge for use.
- A network connection to the account service and the server.

## Install from Community plugins

1. In Obsidian, open **Settings → Community plugins** and select **Browse**.
2. Search for [OpenBot](https://community.obsidian.md/plugins/openbot).
3. Select **Install** and then **Enable**.

If you cannot find OpenBot in the directory, use the package below.

## Install from a package

1. Download [openbot.zip](https://github.com/nightly-labs/openbot-obsidian/releases/latest/download/openbot.zip)
   or [build it](#build-and-test).
2. Extract the `openbot` folder into `.obsidian/plugins/` in your vault. If you changed
   the vault configuration folder, use that folder in place of `.obsidian`.
3. Check that `main.js`, `manifest.json` and `styles.css` are directly in `plugins/openbot/`.
4. Restart Obsidian. In **Settings → Community plugins**, enable community plugins and
   turn on **OpenBot**.

For a manual update, disable OpenBot, replace the three files and enable it again.

## Connect

1. Select the chat icon in the ribbon or run **OpenBot: Open chat** from the command palette.
2. Enter the email address of your OpenBot account.
3. Keep the default **Account service URL** for an OpenBot account on `openbot.run`.
   This also works when your server runs on your own computer or VPS. If you run
   [your own account service](../../docs/self-hosting.md), enter its HTTPS origin,
   for example `https://api.example.com`. Check the address before you request a code.
4. Select **Send sign-in code**. Enter the eight characters from your email.
5. Choose the server and agent. The panel selects the only available option automatically.

If the list is empty, sign in to OpenBot on the host. Open **Server settings → Members**
and turn on **Publish this server**. You can also accept a server invitation in OpenBot.
Then select **Refresh servers** in the sidebar. If the server is offline, start OpenBot
on the host and select **Retry**.

## Ask about a note

- **Attach note** copies the open Markdown note, including changes in the editor.
- **Attach selection** copies only the selected text. You can also select text and run
  **OpenBot: Ask about selected text**. An empty selection clears a previous attachment.
- Open the attachment to review its contents. **Remove** clears it. If you change notes,
  the preview keeps the text you attached. Attach the new note to replace it.
- Enter a question and select **Send**. On desktop, Enter sends and Shift+Enter adds a line.
  On mobile, Enter adds a line. If the message is too long, select a shorter passage.

The message goes to the agent's main chat. You can read recent messages, follow a live reply
and copy text. The plugin does not change any note. Changing agents or servers clears the draft.

## Privacy and sign-out

A message can include the file name and quoted text. The plugin masks recognized secrets,
but you must check for private information before you send it. People with access to the
chat and the agent's model provider can receive that text.

The account service at `https://api.openbot.run` or the service you select handles sign-in and
connection tickets. Signal sets up WebRTC. A TURN relay can carry the encrypted traffic.
If WebRTC is slow to connect and both ends support the Team relay, the plugin can use
an encrypted WebSocket connection through Signal.
Only **Copy** writes a message to the clipboard. The plugin does not read the clipboard.
The plugin does not collect analytics. See [Privacy](../../PRIVACY.md#obsidian-plugin) for
local storage, account records and server data use.

Select **Sign out** before you disable or remove the plugin, or to change the account service.
Closing the panel keeps you signed in. Signing out clears the session from Obsidian secret
storage and requests revocation on the account service. Sent messages stay in the chat.

## Build and test

In the OpenBot repository root, run

```sh
bun install --frozen-lockfile
bun run typecheck:obsidian
bun run --cwd apps/obsidian-plugin build
```

The build writes `apps/obsidian-plugin/dist/openbot.zip` and the three release files in
`apps/obsidian-plugin/dist/openbot/`. The [plugin manifest](manifest.json) is the
source of the plugin version. See [Release the Obsidian plugin](../../docs/RELEASING.md#release-the-obsidian-plugin).

The build uses two files in `adapters/`. One uses the Obsidian window for timers.
The other uses the Unicode 17 emoji pattern for message reactions. The plugin
repository copies these files when it updates the shared sources.

For an end-to-end check, use a test agent on a published development server. Run
`bun run dev` and use the local account service URL from the log. The service must return
development sign-in codes. The test starts a separate Obsidian profile and a temporary vault.
It sends one message to the named agent. A configured provider can charge for this request.

```sh
bun run test:obsidian -- \
  --obsidian="/Applications/Obsidian.app/Contents/MacOS/Obsidian" \
  --auth-api="http://localhost:<port>" --server="<server name>" --agent="<agent name>" \
  --allow-mutations
```

The default email is `openbot-dev-host@example.com`. Use `--email=<test address>` to change it.
The report is in `.openbot-build/obsidian-plugin-e2e/report.json`.

## License

[PolyForm Noncommercial License 1.0.0](../../LICENSE). The bundle includes the licenses
of its dependencies.
