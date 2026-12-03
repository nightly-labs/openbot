### Fixed

- OpenCode agents no longer fill the server's memory with copies of the MCP servers from your own
  OpenCode config. With OpenCode 2.4.3 or later, OpenCode now stops these servers in an agent folder
  that had no chat for 10 minutes, and starts them again at the next message. Before, each folder kept
  its copies for an hour, so on a busy server messages could wait with "This server is low on memory".
  A value that you set yourself in your OpenCode config still applies.
