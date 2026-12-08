### Fixed

- Keep the messages that a person sends in WhatsApp, Slack, Discord or Telegram while 2 earlier
  requests of that person wait. Before, OpenBot refused each further message, so a burst of files
  and texts, or a new message to a WhatsApp agent that was still busy, never reached the agent.
  The message stayed only in the chat history. Now OpenBot adds the message and its files to the
  request of that person that still waits, so the agent answers all of them together. When no
  request waits, the agent's chat in OpenBot now shows that the message did not reach the agent. On
  a joined server, the server must also be on the new version.
