### Fixed

- A Kimi agent no longer ends every turn with "Kimi ended the turn with no answer" when a connected
  app has a tool name that Kimi does not accept, such as a name with a dot. Kimi agents now start
  without that app, and a note names the app and its tool. Agents on other providers keep the app.
  On a joined server, the server must also be on the new version.
