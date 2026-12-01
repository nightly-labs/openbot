### Fixed

- When OpenBot cannot connect to a custom provider, the chat now names the provider and its address,
  and says the cause: the address is not found, the server does not accept the connection, or its
  security certificate is not trusted. The error tells you what to check. Before, the chat said only
  "OpenCode cannot connect to the model provider" for each attempt, and then told you to check the
  network.
