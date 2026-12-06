### Fixed

- A ChatGPT agent whose chat became too long for the model now continues by itself. OpenBot starts a
  new ChatGPT session with the recent chat history and sends the message again, and waiting task
  replies run too. Before, each later message and task reply failed until you started a new chat.
  When this happens on a joined server, the server must also run this version.
