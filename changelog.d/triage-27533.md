### Fixed

- An OpenCode chat no longer stays blocked when the model refuses the saved reasoning of earlier replies
  ("cannot preserve this message field across protocols"). OpenBot starts a new OpenCode session with the
  chat history and sends the message again.
