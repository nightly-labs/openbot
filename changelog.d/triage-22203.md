### Fixed

- A Claude agent no longer saves a rule that you give it into the global Claude Code instruction file
  when "Use my Claude Code setup" is off. Before, the agent saved the rule there, but agents do not read
  that file while the setting is off, so they ignored the rule in later chats. Now the agent keeps the
  rule in its own Instructions. For a rule for all agents, it tells you that the rule applies only to
  that agent, and that the owner or an admin can turn on "Use my Claude Code setup".
