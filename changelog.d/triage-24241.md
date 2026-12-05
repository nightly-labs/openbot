### Fixed

- When Claude starts to compact the context of a chat and then does not do it, the "Compacting
  context" notice now goes away. Before, the notice stayed and its timer continued while the agent
  replied normally, and "New chat" stayed unavailable. For an agent on a server, the server must
  also update to this version.
