### Fixed

- A Claude agent's full answer no longer goes behind the steps button when Claude writes one more short
  message after it, for example because of a Claude Code Stop hook that adds text. The full answer now
  shows in the chat as an update, and the short message shows as the reply. As before, chat apps,
  notifications and voice use the short message as the reply; chat apps with progress updates on, and
  live voice, also get the full answer as an update. A server that runs the agent must also be on the new
  version.
