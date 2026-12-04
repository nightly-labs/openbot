### Fixed

- With "Use my Claude Code setup" on, Claude agents on an added Claude account, or on a server that
  runs on this computer, now run the hooks and load the enabled plugins of `~/.claude`. Before, they
  read only the Claude folder that OpenBot makes for that account or server. The sign-in of each
  account does not change.
