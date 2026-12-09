### Fixed

- Start a new Grok session with the chat history and send the message again when the model refuses
  the request with "Invalid arguments passed to the model", for example after the agent opened a
  broken image. Before, each new message to that agent failed with the same error until somebody
  started a new chat. A joined or hosted server must also be on the new version.
