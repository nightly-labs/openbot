### Fixed

- Stop a message that an agent sends from its own chat to WhatsApp, Slack, Discord or Telegram when
  it has a value that you saved as a secret, such as a Vault password or key, or text that looks
  like a key or a password. Before, OpenBot sent the message with "[redacted]" in place of the
  value, in your name, and told the agent that it was sent. Now nothing is sent, and the agent tells
  you that it could not send it, so you can send the value yourself. On a joined server, the server
  must also be on the new version.
