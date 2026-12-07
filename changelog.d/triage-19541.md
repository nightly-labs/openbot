### Fixed

- When you send a message to a new agent while it writes its greeting, the agent now stops the
  greeting and answers your message at once. Your message shows in the chat at once, and no greeting
  comes above it later. Before, the message went to the message queue and showed in the chat only
  after the greeting. This happened with agents that cannot take a new message during a turn. In
  the web client and in a desktop app joined to a server, the server must also be on the new
  version.
