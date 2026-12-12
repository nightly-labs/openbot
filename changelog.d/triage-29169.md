### Fixed

- Grok agents no longer show "choose Sign in" for an app that is already signed in in OpenBot.
  Grok also started its own copy of the MCP servers in your Claude Code and Cursor settings, and
  that copy had no sign-in. Grok agents now get their apps only from Marketplace, Apps, as Claude
  agents do. To keep an app from your Claude Code or Cursor settings, add it in Marketplace, Apps.
  To load those settings in Grok again, set `mcps = true` under `[compat.claude]` or
  `[compat.cursor]` in `~/.grok/config.toml`.
  On a joined server, the server must also be on the new version.
