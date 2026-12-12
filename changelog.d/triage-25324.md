### Fixed

- When a Pi agent with Workspace only access stops because the sandbox blocks a write, for example from
  a Pi extension that saves its own data, the failed message now says that Workspace only blocks it and
  that you can try Full access. Before, it showed only "Pi process closed (1)" or told you to send the
  message again.
