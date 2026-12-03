### Fixed

- When the model provider of an OpenCode agent limits requests (a rate limit), the agent no longer
  stays "working" with no activity. The chat now says that the provider limits requests and when
  OpenCode tries again. When the agent has an Automatic backup model that can take over, OpenBot moves
  the message to the backup model at once.
