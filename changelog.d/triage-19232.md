### Fixed

- On macOS, a Kimi agent with "Workspace only" access that uses Kimi CLI 1.x now runs its commands
  and its OpenBot tools, such as a channel result, without a "Grant permissions" card. When the agent
  also has other MCP apps, Kimi CLI 1.x does not tell which app a tool comes from, so these actions
  still ask.
