### Fixed

- When a Pi agent takes too long to compact a chat, OpenBot now stops the compaction in Pi too, and
  shows only "Compacting this chat timed out, so OpenBot stopped it." Before, Pi continued to compact
  in the background, and the chat then showed the raw text "Pi request timed out: compact".
- When a chat does not fit the context window of a model on a hosted custom provider of Pi, OpenBot
  now tells you to enter the model's real context window in its provider settings. Before, it gave
  steps for Ollama and LM Studio. On a joined server, the server must also be on the new version.
