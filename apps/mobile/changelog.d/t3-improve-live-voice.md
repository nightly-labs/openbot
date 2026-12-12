### Changed

- In **Settings → Voice → Pause before sending**, you can now select 0.5 seconds.
  The default stays at 1.5 seconds. This setting does not affect GPT live voice.
- When you start a call with the phone voice, OpenBot can load an idle Codex chat while you
  speak. **Update OpenBot on the server to use this change.**
- GPT live voice can answer simple questions directly. These exchanges stay out of your chat.
  Your agent handles requests about your chats, files and tasks. OpenBot can load an idle Codex
  chat while you speak. The voice can also summarize longer replies without a second model call.
  **Update OpenBot on the server to use this change.**

### Security

- GPT live voice masks secrets in requests and call context before it sends them to your agent.
  It checks the answer again after it removes text formatting.
