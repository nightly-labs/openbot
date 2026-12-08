### Fixed

- When Grok says that the session of a chat is not loaded, OpenBot opens the session again and
  sends the message one more time. Before, the message failed with "Invalid params: unknown session
  id". The chat keeps its history. If the second try also fails, OpenBot asks you to send the
  message again.
