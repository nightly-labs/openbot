### Fixed

- When a local MCP server stops during **Test connection**, OpenBot now shows its exit code and the
  text that it wrote, also when it wrote the text to its normal output. When it wrote nothing, the
  message now says that OpenBot starts it with fewer environment variables than a terminal, and not
  in the folder of the terminal, and names the **Environment variable passthrough** and
  **Working directory** settings. Before, the message only said to run the command in a terminal,
  where the server often worked.
