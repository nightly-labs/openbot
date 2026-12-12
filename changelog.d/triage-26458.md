### Fixed

- Start the agent's AI provider again when a message comes in from Discord, Telegram, Slack or
  WhatsApp. Before, when a provider such as Claude Code did not start several times in a row, only a
  message in the OpenBot chat or a routine started it again. Messages from these apps waited with
  "Waiting for an earlier request to finish" and then "Too many requests are waiting", sometimes for
  hours. Now the next message from these apps tries to start the provider, and the waiting messages
  run when it starts. On a joined server, the server must also be on the new version.
