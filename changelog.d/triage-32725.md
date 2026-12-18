### Fixed

- A chat with a MiniMax model that has more images than the model accepts now starts a new session with the chat history and tries the message again. Before, every new message failed with "the num of image is larger than the limit: 20 (2013)", and the chat stayed unusable.
