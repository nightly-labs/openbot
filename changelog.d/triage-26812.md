### Fixed

- Keep Muse agents working when an app (MCP server) starts slowly and has a tool that Muse cannot
  read. Before, OpenBot checked an app for at most 10 seconds and then gave it to Muse unchecked, so
  each turn failed with "Recursive JSON schemas are not currently supported". This happened most
  often on Windows, where apps can be slow at their first start. Now the first chat waits at most 15
  seconds for the check. A Muse chat does not get an app while its check still runs, and the "MCP
  server not started" alert names the app. The check continues, and a later chat gets the app when the
  check finds no problem. On a joined server, the server must also be on the new version.
- Find more tools that Muse cannot read, such as tools whose input refers to itself through an
  `$anchor` or an `$id` address. Before, OpenBot gave these tools to Muse, and the turn failed.
