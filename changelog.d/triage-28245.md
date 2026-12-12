### Fixed

- An Antigravity or OpenCode agent no longer stays "working" with its messages in the queue when
  compacting its chat does not finish. OpenBot stops the compaction after a time limit and sends the
  waiting messages in the same chat. The chat keeps its current session until the new one is ready.
