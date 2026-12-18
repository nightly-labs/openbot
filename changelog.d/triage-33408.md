### Fixed

- An OpenCode chat with a llama.cpp model that cannot read images works again after you send
  an image. Before, every later message failed with "The model provider failed on its side".
  Now OpenBot tells you that the model cannot read the image, starts a new session with the
  chat history, and your next message works.
