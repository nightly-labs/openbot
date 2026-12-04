### Fixed

- The window no longer stops for a long time when a Pi agent ends a turn that read a lot of data, such as a
  large spreadsheet or a database query. OpenBot no longer scans every tool result of the turn for secrets
  a second time at the end of the turn.
