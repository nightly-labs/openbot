### Fixed

- A ChatGPT account after the first now uses the model list file and the model address that you set
  for Codex in its `config.toml`. Before, such an account did not find a model from that list: each
  turn showed "Model metadata … not found", the request failed, and the agent moved to its backup
  model.
