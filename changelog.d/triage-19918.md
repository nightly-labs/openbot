### Fixed

- An MCP sign-in that does not come back to OpenBot now opens OpenBot directly on the next try,
  when OpenBot is the app that opens `openbot://` links. Before, it needed three tries. This helps
  servers such as Octoparse, whose sign-in page says that the sign-in finished but whose return to
  OpenBot the browser blocks. A joined server must also be on this version.
