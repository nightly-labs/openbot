### Fixed

- A chat with many images no longer stops when the model refuses it as too large. OpenBot now starts
  a new session with the chat history and sends your message again, also for Codex, OpenCode and
  Gemini. Before, only Claude and Pi chats did this, and the other chats showed the raw error, such as
  `413 Payload Too Large`, on each new message.
