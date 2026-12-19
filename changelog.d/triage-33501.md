### Fixed

- Stop OpenBot from closing about 2 minutes after each start when an agent has a very long Codex or Claude turn in its history. Before, the history import read the full text of the turn at one time, ran out of memory, and then did the same at each start.
