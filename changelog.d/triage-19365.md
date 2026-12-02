### Fixed

- When a ChatGPT agent gets no update from the provider for 1 minute or more and the provider then
  tries the request again, the chat now shows the retry warning at once. Before, the warning came
  only at the third try. When the provider stops sending data, each try waits 5 minutes, so the
  warning came after approximately 15 minutes. When the provider tries again within 1 minute of its
  last update, the chat still shows the warning only at the third try. On a joined server, the
  server must also be on this version.
