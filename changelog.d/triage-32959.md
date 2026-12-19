### Fixed

- When a usage limit stops a turn that already did work, the messages that already went into that turn
  now continue in one turn with the first message. Before, each of them could start its own turn and
  repeat work.
