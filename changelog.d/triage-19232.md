### Fixed

- A Kimi agent at Workspace only now runs its commands and its OpenBot tools, such as a channel
  result, without a "Grant permissions" card when it uses Kimi CLI 1.x. When the agent has other MCP
  apps, Kimi CLI 1.x does not tell which app a tool comes from, so these actions still ask.
