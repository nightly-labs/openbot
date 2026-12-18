### Changed

- Claude, Codex and Gemini can answer a message while a command runs. Codex and Gemini can also answer while several commands run together. If your message is in the queue, select Steer to send it now. For long command waits, use Codex CLI 0.178.0 or later or Antigravity CLI 1.6.0 or later. **If you use a joined server, update OpenBot on the server.**
- Codex can start long commands and wait for them in one model response. OpenBot no longer sends a model request each minute while it waits. Codex CLI 0.178.0 or later also supports longer waits in code mode and in background terminals.

### Fixed

- OpenBot could stop a quiet Codex command after an hour. It now checks that Codex is still waiting for the command.
- Stop could leave the first command running when Codex started another one. OpenBot now asks Codex to stop all commands that it can identify as part of the active task.
- Codex could take twice as long to stop if you sent a message just before you selected Stop.
- A queued message could show as interrupted after the agent finished it.
- When you change providers, OpenBot keeps the work steps from each part of a Codex command that received a message.
- After a restart, OpenBot keeps the result of a Codex command that received a message. It does not send the request again if Codex already finished it.
- Gemini could hide a short reply until the command finished.
- The buttons for a queued message could keep their old state after the message changed.
