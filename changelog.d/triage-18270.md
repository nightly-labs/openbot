### Fixed

- When ChatGPT compacts a chat again and again and the chat stays too full, OpenBot now starts a
  fresh ChatGPT session for the next message in the same chat, also in channels. Before, each new
  message in that chat stopped again, and the error told you to turn off MCP servers or Computer Use,
  which did not help. On a joined server, the server must also be on this version.
