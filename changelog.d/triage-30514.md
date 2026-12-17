### Fixed

- Codex agents work again when a ChatGPT workspace requires the automatic review of Codex, for
  example a ChatGPT Edu or Enterprise workspace. Before, each message and each channel task failed
  with "invalid thread settings override". The agent now tells you once that Codex approves or
  declines its actions, so OpenBot does not ask you first. The server must also be on the new
  version.
