### Fixed

- Claude agents no longer write a whole long chat to the prompt cache again after a change to their
  profile, folders, MCP apps, Vault or Computer Use. The agent gets the change with the next message,
  and the chat history is still read from the cache, so long chats use less of the usage limit.
