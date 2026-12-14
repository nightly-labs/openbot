### Fixed

- A routine that runs in its own thread no longer runs in the agent's main chat when the agent has 50
  open threads. OpenBot archives the oldest finished routine threads to make room. When no routine
  thread can be archived, the run fails and tells you to archive a thread, and the main chat stays free.
