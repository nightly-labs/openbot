### Fixed

- When the `CLAUDE_CODE_OAUTH_TOKEN` environment variable gives Claude Code its sign-in, the Claude row in
  Settings now says so, and that a new sign-in in OpenBot does not replace the token. Before, the row showed
  a normal connected Claude account. When Claude refuses that token, the chat now says where the token is
  set and how to remove or replace it. Before, it showed only "Failed to authenticate", and a new sign-in
  seemed to fix the connection but did not. On a joined server, the server must also have this version.
