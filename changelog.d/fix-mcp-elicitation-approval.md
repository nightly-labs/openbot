### Fixed

- MCP tools that ask the user for approval or input (standard `elicitation/create` in form or URL mode, and Google Workspace `input_required` multi-round-trip prompts) now work across OpenBot tool calls, the MCP OAuth proxy, stdio MCP relays, and ACP sessions, even when a provider CLI does not declare `capabilities.elicitation`.
- HTTP 400 JSON-RPC errors returned by MCP servers during tool calls now surface the server's error message instead of a generic HTTP 400 message.
