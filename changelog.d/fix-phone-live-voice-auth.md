### Fixed

- Codex live voice now works when Codex on the server uses its own model provider, for example an
  OpenAI-compatible proxy in `~/.codex/config.toml`. Before, the call started and the voice spoke,
  but after some seconds the call stopped with "Sign in to Codex with your ChatGPT account to use
  live voice", in the desktop app and in the phone app. The server must also be on the new version.
