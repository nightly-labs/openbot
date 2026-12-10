### Fixed

- An OpenCode agent with Computer Use now runs each chat that uses Computer Use in its own OpenCode
  process. Before, OpenCode kept the Computer Use tools of a closed chat for all chats in the same
  folder. Other chats, also chats with Computer Use off, could still see and use them, and OpenCode
  tried again and again to connect to a closed Computer Use server. Now OpenBot stops that process
  with the chat, and turning Computer Use on or off keeps the chat and its history. On a joined
  server, the server must also be on the new version.
