### Fixed

- Move a message to the agent's automatic backup when the provider refuses the sign-in before the turn
  starts, such as ChatGPT with "your refresh token was revoked". Before, the message failed and the
  backup did not run. Now the backup answers the same message, and the chat shows the sign-in error
  once, so you know to sign in again in Providers. On a joined server, the server must also be on the
  new version.
