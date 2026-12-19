### Fixed

- OpenCode agents: when a model provider that you set up in OpenCode's own `opencode.json` refuses a request, the chat no longer says that OpenCode has no sign-in for the provider. It now shows the reason that the provider gave, such as a plan that does not include the model or a balance of zero, without the key.
