### Fixed

- The context meter of a Claude agent now updates during a turn, after each model request. Before, it
  showed the size from the end of the previous turn, so a normal automatic compaction looked like it
  started at a low percentage. On a joined server, the server must also be on the new version.
