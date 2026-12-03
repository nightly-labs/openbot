### Fixed

- An agent that uses its own ChatGPT account now tries again when ChatGPT cannot reach its service
  at start. Before, the message did not start and the agent showed only "workspace routing discovery
  timed out". When the second try also fails, the agent now says that ChatGPT cannot connect to its
  service, and that you can check your internet connection and try again. On a joined server, the
  server must also be on this version.
