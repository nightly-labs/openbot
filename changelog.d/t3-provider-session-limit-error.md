### Fixed

- Continue a chat when a model service allows only a set number of turns in one session, such as
  100. OpenBot starts a new session with the chat history and tells you to try again. Before, each
  later message failed with the same technical error until you restarted OpenBot.
