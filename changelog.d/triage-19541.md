### Fixed

- A message that you send to a new agent while it gets ready now shows in the chat at once. Before,
  the message went to the message queue and showed in the chat only after the agent's greeting,
  1 to 3 seconds later. This happened with agents that cannot take a new message during a turn. In
  the web client and in a desktop app joined to a server, the server must also be on the new
  version.
