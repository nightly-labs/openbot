### Fixed

- A message from another agent that arrives after an agent asked for a new chat now waits in the
  queue and runs in the same chat. Before, it could go into the ending turn and be lost without a
  reply.
