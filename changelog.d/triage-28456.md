### Fixed

- An OpenRouter chat now continues after OpenRouter refuses to send its earlier reasoning to a
  different provider, for example after you limit OpenRouter to your own provider keys. OpenBot starts a new
  OpenRouter session with the chat history and sends your message again. Before, each message in
  that chat failed with a 404 error. The server must also be on this version.
