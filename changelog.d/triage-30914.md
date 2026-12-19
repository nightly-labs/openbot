### Fixed

- When an OpenCode model writes its thinking inside its reply between `<think>` tags, the thinking now
  shows live in the steps above the reply. Before, the chat stayed empty, "OpenCode has sent no update"
  showed while the model was thinking, and when the turn stopped before the thinking ended, the raw
  thinking text with its tag showed as the reply.
