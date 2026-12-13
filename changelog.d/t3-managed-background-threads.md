### Changed

- An agent now keeps background work in its own threads. When you ask for work in the background,
  or for work that keeps the chat free, the agent starts a thread that you see in its thread tabs and
  in the Threads list. When you add to the same topic later, the agent sends it to the same thread
  and does not start a new one. Before, Claude agents often used a short helper that you could not
  open again.
- The update that a thread sends to the main chat now shows the name of the thread. Click the name to
  open the thread.
