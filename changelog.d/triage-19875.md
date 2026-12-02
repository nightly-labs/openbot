### Fixed

- The approval card for an app tool that a Gemini (Antigravity) or other ACP agent wants to use now
  names the app and the action in plain words, such as "Use the Notion app: list recent pages", and
  shows what the call sends. Before, each call showed the same raw text, such as
  "Run mcp_notion_notion-list-recent-pages", so a new request looked like the one you had just
  allowed. The agent's row in the chat list shows the same name.
