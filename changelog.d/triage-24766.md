### Fixed

- When a model provider refuses the key of the OpenCode that OpenBot downloaded, and your installed
  OpenCode has a newer key for that provider, the chat now says that the key is an old copy and
  tells you to select "Use installed version" in the OpenCode settings. Before, it told you to run
  `opencode auth login` in a terminal, which did not fix the key that OpenBot's OpenCode uses.
