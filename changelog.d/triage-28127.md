### Fixed

- A ChatGPT agent keeps working after the model refuses a picture. Before, each later message to the
  agent failed with "Invalid image in your last message", also a message with text only, until you
  started a new chat. Now OpenBot continues the chat in a new session with the chat history and
  without the picture.
