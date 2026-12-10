### Fixed

- When "Pool accounts" is on for Claude, the background subagents of an agent no longer stop when a
  new message comes in while they run in a task or a chat app thread. Before, only work in the main
  chat kept the agent on its account. Now the agent stays on the current account until the background
  work of all its threads ends, and then moves. A joined server must also be on this version.
