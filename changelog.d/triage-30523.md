### Fixed

- Send the messages that an agent already read during a turn only one time when that turn stops at a
  usage limit. Before, after the agent continued its task, it got these messages again as new
  turns, with no mark that they were old.
