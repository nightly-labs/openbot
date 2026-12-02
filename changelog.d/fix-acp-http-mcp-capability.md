### Fixed

- Agents that do not support HTTP MCP servers, such as some custom ACP agents, now skip those
  servers instead of failing every message. Before, an HTTP MCP server like the GitHub connector
  made each turn fail with "Invalid params: Only stdio MCP servers are supported."
