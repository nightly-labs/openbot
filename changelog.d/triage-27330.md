### Fixed

- Stop an agent's post to WhatsApp, Slack, Discord or Telegram when it has a value that you saved as a
  secret, such as a Vault password or key, or another key. Before, OpenBot sent the post with
  "[redacted]" in place of the value, in your name, and told the agent that the post was sent. Now
  nothing is sent, and the agent tells you that it could not send it, so you can send the value
  yourself. On a joined server, the server must also be on the new version.
