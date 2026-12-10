### Fixed

- An Antigravity or OpenCode agent no longer stays "working" with its messages in the queue when
  compacting its chat does not finish. After the time limit, OpenBot stops the compaction, tells you
  that the chat did not change, and sends the waiting messages to the agent. The old session stays in
  use until the new one is ready.
