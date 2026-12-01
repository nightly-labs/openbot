### Fixed

- When an agent step (for example, a command) shows no progress for a long time and OpenBot ends the
  turn, the chat now names that step: "The step "Running a command…" showed no progress for a long
  time, so OpenBot ended this turn. Send the message again." Before, the message said that the model
  stopped responding and told you to choose another model, also when the model worked. This applies
  to OpenCode, Grok, Mistral and Antigravity agents. The computer or server must also be on this
  version.
