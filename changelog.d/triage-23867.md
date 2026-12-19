### Fixed

- A Pi agent on a model service that reports more tokens than the context window after a reply, such
  as a Hermes gateway that adds up the usage of all its model calls, no longer shows "This chat does
  not fit in the model's context window" and no longer stops automatic compaction. Before, the chat
  showed this message two times after a reply, said that two compactions failed, and showed a
  context meter above 100%. On a joined server, the server must also be on the new version.
