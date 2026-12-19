### Fixed

- When a message in a thread waits because the agent compacts the context of that thread, the
  thread and its row in the Threads list now show "Compacting context". Before, they showed
  "Waiting for other work of this agent to finish.", also when no other work of the agent ran.
