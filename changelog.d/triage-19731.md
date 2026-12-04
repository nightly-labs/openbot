### Fixed

- When an agent's turn fails before it writes a reply, the chat now keeps a row that tells why, for
  example "ChatGPT ended the turn with no answer. Send the message again, or start a new chat."
  Before, the reason showed only in a banner that went away when you sent the next message or
  restarted the app. The chat then showed only your messages with no reply. The agent can also read
  these rows in its chat history now. On the phone, the failed message keeps its "Failed" line as
  before. For an agent on a server, the server must also be on the new version.
