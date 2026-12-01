### Security

- On Windows, OpenBot starts local MCP servers and other tools with cross-spawn 7.1.2. Before, a
  crafted command or argument for a batch file, such as `npx.cmd`, could run other commands
  (GHSA-ghv9-86vm-4v8m).
