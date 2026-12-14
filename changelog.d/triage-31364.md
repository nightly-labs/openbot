### Fixed

- A message to a custom agent such as Command Code no longer fails each time after a very long
  chat. Before, when the agent could not open its saved session again, every message failed with
  "Maximum call stack size exceeded". Now the agent continues in a new session and gets the recent
  messages of the chat.
