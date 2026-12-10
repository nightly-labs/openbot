### Fixed

- A Muse agent now starts its turn when one of its apps has the same name as an app in Muse's own
  setup. OpenBot now gives its apps to Muse with an `openbot_` name prefix. Before, Muse refused the
  chat with the error "session MCP server name conflicts with a host or plugin server".
