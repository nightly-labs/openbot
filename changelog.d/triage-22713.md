### Fixed

- When an OpenCode model that reads only text gets an image, for example a Computer Use screenshot on
  a local model, OpenBot now stops at the first refusal. It starts a new session without the image and
  tells you to send your message again without the file, or to clear Images at Accepts. Before, the
  chat showed "The model provider is busy" for about 2 minutes, and later turns in the same chat failed
  too. When the agent runs on a joined server, the server must be on the new version.
