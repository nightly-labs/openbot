### Fixed

- Reduce short app freezes on computers and servers with long histories. Before, the app could stop
  for a moment when it cleaned up old activity of a busy chat, checked old imported history at
  start, listed pinned messages, checked the open runs of agents with many routine runs, or found
  the earlier work of agents in a channel with many messages.
- Stop a short app freeze on Windows and macOS when the app closes a team connection helper that
  does not respond.
- Save chat replies faster. The app now updates the chat search index in the background, so a
  long reply does not stop the app while it saves. Search still finds a new message at once.
- Start fewer helper processes. Pi agents now use the model list again for one minute and update
  their model catalog at most once in ten minutes. Linux servers read process data directly
  instead of starting `ps` each minute, and the app keeps the version of an agent tool until the
  tool file changes on all platforms, not only on Windows.
- Reduce memory work on busy servers. A chat with many helper agents now sends their progress at
  most four times a second, not on each update. The server start check and the chat sync of
  queued messages no longer read data that they do not use.
- Reduce work when a queued message changes. The chat update check no longer builds two full copies
  of a long chat, and the model list is copied without a deep clone.

### Changed

- Find slow app windows. When an app window has two or more tasks over 200 ms in a minute, the app
  records a short CPU profile of that window and, with analytics on, sends the names and places of
  the five busiest functions of OpenBot's window code (`system_renderer_profile`), at most once in
  six hours. It sends no URL, path, value or text of the user.
