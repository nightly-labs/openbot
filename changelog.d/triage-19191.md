### Fixed

- A Telegram workflow trigger with text in "Text contains" now also starts from a direct chat with the
  bot. A message without that text still goes to the Telegram Orchestrator, and a trigger with no text
  still starts only from a group. The workflow editor now says this under the text. On a joined
  server, the server must also be on this version.
