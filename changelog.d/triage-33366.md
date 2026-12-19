### Fixed

- An agent that works on a task from a linked server or an MCP app now gives its answer as text
  when an OpenBot tool is not available there. Before, each such tool said "Invalid tool discovery
  arguments", so the agent thought that the server was broken and stopped with a blocker.
