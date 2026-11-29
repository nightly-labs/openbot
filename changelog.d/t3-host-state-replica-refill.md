### Changed

- The account service refreshes its saved host and session copies from a database replica when nothing changed since the last refresh, so its main database gets fewer reads.
