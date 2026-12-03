### Fixed

- A direct Telegram chat that another OpenBot account still held, for example after a Disconnect that
  could not reach the OpenBot service, can now be connected again. Before, Telegram answered "Another
  OpenBot account is connected to this chat", and the other account had no Disconnect button for it.
  Now the new link moves the chat to your account. A group that another account holds still stays with
  that account.
