### Changed

- With "Use my Claude Code setup" on, Claude agents can now use your claude.ai connectors, such as
  Gmail and Google Calendar, and the MCP servers of your Claude Code plugins. Before, OpenBot blocked
  them. Agents can use these tools without asking first. An agent with Workspace only for Access does
  not get them. MCP servers that you added to Claude Code yourself, and servers in a project
  `.mcp.json`, still do not load: add them in OpenBot. On a joined server, the server must be on the
  new version and uses its own Claude account. A change of the switch now applies to open chats at
  their next message.
- **If you do not want Claude agents to use your claude.ai connectors or plugin tools, turn off Use my Claude Code setup on a computer after you upgrade.**
