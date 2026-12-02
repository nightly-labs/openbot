### Fixed

- When a ChatGPT agent gets no answer from the provider for 1 minute or more and the provider then
  tries the request again, the chat now shows the retry warning at once. Before, the warning came
  only at the third try. When the provider stops sending data, each try waits 5 minutes, so the
  chat showed only that the agent works for approximately 15 minutes. Fast reconnects still show
  no warning. On a joined server, the server must also be on this version.
