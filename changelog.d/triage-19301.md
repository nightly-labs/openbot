### Fixed

- A custom agent that does not accept OpenBot's tools, such as the OpenClaw ACP gateway, can now
  chat. OpenBot opens its session again without the tools and tells you once that the agent works
  without them. Before, "Check agent" passed, but each message failed with "ACP bridge mode does not
  support per-session MCP servers".
