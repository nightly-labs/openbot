### Fixed

- An agent no longer shows a provider error when its provider writes a log record with the level
  info, debug or warning that only contains a word such as "error". Records with an error level
  still show as errors. On a joined server, the server must also be on the new version.
