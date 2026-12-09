### Fixed

- Stop an agent turn at the first "out of memory" error from a local model server, such as Ollama
  or LM Studio. Before, OpenCode sent the same request again many times, the computer became very
  slow, and the automatic backup model started only after some minutes. Now the backup model
  continues the work at once, or the chat tells you how to make the chat fit in memory.
- For an agent on a joined server, the server must also be on this version for this fix.
