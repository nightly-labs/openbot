### Fixed

- A message that an agent sends to one of its own tasks no longer waits for hours while the agent's other tasks use all parallel threads. When the task wakes after a background job, the messages that wait for it start when that turn ends, oldest first.
