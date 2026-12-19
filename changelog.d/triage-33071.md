### Fixed

- When a message in a thread waits because the agent compacts the context of that thread, the
  thread now shows "Compacting context". Before, it showed "Waiting for other work of this agent
  to finish.", also when no other work of the agent ran. This also applies on the Tasks page and in
  the web client.
