### Fixed

- Continue an OpenCode chat when the model service allows only a set number of turns in one session,
  such as 100. OpenBot now starts a new session with the chat history, as it already did for other
  providers. Before, each later message failed with "This conversation has reached 100 model turns".
