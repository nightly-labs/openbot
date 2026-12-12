### Fixed

- An OpenCode subagent can use OpenBot tools, such as sending a message to a teammate or starting a
  task, while other chats in the same folder are busy. Before, these calls failed with "did not name
  its session" when two or more of these chats were busy at the same time. On a joined server, the
  server must also be on the new version.
