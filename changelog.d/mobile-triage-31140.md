### Fixed

- When the connection between ChatGPT and OpenBot closes after the agent started its answer, the
  agent now continues the answer one time by itself. Before, the chat marked your message as not
  delivered and asked you to send it again, also when the agent had already replied. When the
  connection closes again, the chat shows the message one time. On a joined server, the server must
  also be on the new version.
