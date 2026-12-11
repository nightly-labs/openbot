### Fixed

- When Grok or another ACP provider cannot start an MCP app because the app server has too many
  requests, the notice now names the provider and the app and says to wait a few minutes. Before, it
  showed only "Too many requests. Wait a moment, then try again." The notice no longer shows "Open
  Marketplace" when waiting is the only fix.
- When Grok or another ACP provider cannot reach an MCP app, or the app server is down, the notice
  now uses the same plain text as for Codex. Before, it showed the long technical error of the
  provider.
