### Fixed

- After you compact the chat of a Pi agent, the context meter shows that the size is not known until
  the agent replies again. Before, it kept the size from before the compaction, so it looked as if
  the compaction did nothing. This also applies to side threads.
