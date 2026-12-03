### Fixed

- When GitHub Copilot did not load OpenBot's tools for a message, for example because it could not get its
  MCP policy from GitHub, the message no longer ends as a success without the tools. It now ends with "GitHub
  Copilot ran this message without OpenBot's tools… Try again.", and the next message opens the session again
  with the tools.
