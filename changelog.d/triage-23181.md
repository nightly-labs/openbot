### Fixed

- When a server runs out of memory and the system stops an agent provider, such as ChatGPT, the
  stopped replies now say that the server was low on memory. They also tell you to let fewer
  agents work at the same time before you send the message again, and a hosted server also says
  that a larger plan gives it more memory. Before, the chat showed only "ChatGPT stopped before it
  answered", and the provider status showed "Codex App Server exited with signal SIGKILL". The
  server must also be on the new version.
