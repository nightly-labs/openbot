### Fixed

- When a Claude helper agent stops on the usage limit while the agent works on your message, the agent
  now moves to its backup model or backup account and continues the same request. Before, the turn ended
  with an empty reply, and the work continued only after a new message. A joined server must also be on
  the new version.
