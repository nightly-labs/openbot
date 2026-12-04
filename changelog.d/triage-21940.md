### Fixed

- When a custom provider that runs on Pi does not accept the connection, the chat now names the provider and its
  address, and says to start the service and check its base URL in Server settings → Providers. Before, the chat
  showed only a technical error such as "Connection error.: ECONNREFUSED". Other network errors of Pi agents now
  also show a plain message.
