### Fixed

- A long Codex or Claude chat no longer shows the red error "A compacted provider history item has
  no content." after a start or a provider restart. Before, two loads of the chat history could run
  at the same time, and one of them stopped with this error. No messages were lost.
