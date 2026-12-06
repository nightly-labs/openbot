### Fixed

- When Cloudflare Workers AI refuses the messages that OpenCode sends to a model, the chat now says
  that sending the message again does not help, and tells you to select a different model or add a
  backup model. A backup model takes over as for other refused requests. Before, the chat showed only
  the raw provider error "Bad input: Error: oneOf at '/' not met".
