### Fixed

- A Claude Code agent now recovers when Claude Code cannot find the saved session of a chat while
  a message starts. OpenBot starts a new session with the chat history and sends the message again.
  Before, each message failed with "No conversation found with session ID", also in WhatsApp and
  other chat-app conversations, and "New chat" did not help.
