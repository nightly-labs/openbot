### Fixed

- Start a new OpenCode session with the chat history when OpenCode Go refuses an earlier tool result
  or file in the chat ("Input should be a valid string", `messages.N.tool.content.str`). Before, each
  new message in that chat failed with "The model provider failed on its side". A joined or hosted
  server must also be on the new version.
