### Fixed

- Start a new Grok session with the chat history and send the message again when the model refuses an
  earlier item in the chat, such as the pages of a PDF that the agent read
  (`messages[N].content did not match any supported type`). Before, each new message to that agent
  failed with the same error until somebody changed its model. A joined or hosted server must also be
  on the new version.
