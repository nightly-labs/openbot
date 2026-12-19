### Fixed

- A Grok agent no longer runs your Claude Code and Cursor hooks. Before, OpenBot's short Grok model
  checks ran them, so a hook that shows a desktop alert (for example "finished · grok") fired many
  times, also when no agent used Grok. To run these hooks in Grok agent turns again, add
  `hooks = true` under `[compat.claude]` (or `[compat.cursor]`) in `~/.grok/config.toml`. Grok's own
  hooks are not changed.
