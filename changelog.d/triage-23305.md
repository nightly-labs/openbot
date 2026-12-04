### Fixed

- A Claude agent with automatic backup models now moves to its backup when Claude says that your
  organization has disabled Claude subscription access. Before, each chat message and routine run
  failed on that account. The agent skips other models on the same Claude account, and the chat shows
  Claude's reason.
- When a channel lead's provider refuses access for its account, the channel now says that the
  provider refused access for this account, not that the sign-in expired.
