### Fixed

- When ChatGPT stops an answer before it is complete, the agent now continues the answer one time by
  itself. When the answer stops again, the chat and the thread say that the agent stopped before it
  finished its answer and that you can send the message again. Before, they showed the provider text
  "Incomplete response returned". "Copy details" keeps the provider text. On a joined server, the
  server must also be on the new version.
