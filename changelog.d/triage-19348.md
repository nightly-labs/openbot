### Fixed

- When a model stopped two chats of one agent at the same time, for example at a Gemini usage limit,
  the stopped message ran again on the same model and failed, and the agent did not move to its
  automatic backup model. Now the stopped message waits until the other chat's turn ends. Then the
  agent moves to its backup model, and the message continues there with the work that it did before.
  On a joined server, the server must also be on this version.
