### Fixed

- A call to a signed-in MCP app, such as Google Calendar or Gmail, that gets no answer for 5 minutes now
  fails with "The server did not answer in 300 seconds." The agent can continue its turn. Before, an
  OpenCode agent stayed busy for 30 minutes and then the full turn failed, and scheduled runs were
  skipped meanwhile.
