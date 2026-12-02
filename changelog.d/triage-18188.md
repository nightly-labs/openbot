### Fixed

- A Devin agent no longer shows "Devin error" messages for log lines that Devin writes while it
  works, for example when a command such as `npm ci` shows a progress bar on Windows. These lines
  go to the log. Errors that stop a turn, and a Devin process that stops, still show. On a joined
  server, the server must also be on this version.
