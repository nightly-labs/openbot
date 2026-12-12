### Changed

- In **Settings → Voice → Pause before sending**, you can now select 0.5 or 1 second.
  The default stays at 1.5 seconds. This setting does not affect GPT live voice.
- In a voice conversation, OpenBot can load the local voice and an idle Codex chat while
  you speak. Supertonic starts the first phrase with a shorter pause.
  **For early chat loading on a joined server, update OpenBot on the server.**
- GPT live voice can answer simple questions directly. These exchanges stay out of your chat.
  Your agent handles requests about your chats, files and tasks. OpenBot can load an idle Codex
  chat while you speak. The voice can also summarize longer replies without a second model call.
  **For a joined server, update OpenBot on the server.**

### Security

- GPT live voice masks secrets in requests and call context before it sends them to your agent.
  It checks the answer again after it removes text formatting.
