### Fixed

- When you select Compact context and a Pi agent has nothing to compact, the compaction now completes
  also when the chat is almost full. Before, a chat at 80% or more of the context window showed "Could
  not compact context" and "This chat does not fit in the model's context window", with advice for
  Ollama and LM Studio, also for providers that are not Ollama or LM Studio. When automatic
  compaction cannot make a full chat smaller, OpenBot still stops it and tells you. On a joined
  server, the server must also be on the new version.
