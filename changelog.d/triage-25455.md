### Fixed

- On a Linux server, the memory limit of the agents now follows a change of the `MemoryMax` of
  `openbot.service` while the service runs. Before, the agents kept the limit that was calculated at
  the start of the service, so after a live increase the agent turns stopped again and again because
  the system ran out of memory for them. Now the limit changes within one minute, with no restart.
