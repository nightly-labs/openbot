### Fixed

- Tell the user why a Pi agent ended a turn with no answer when Pi could not summarize a long chat.
  Before, the chat showed only "ended the turn with no answer", and sending the message again failed
  in the same way. Now the chat says that the chat is too long to summarize and that a new chat is
  necessary. For an agent on a joined server, the server must also be on this version.
