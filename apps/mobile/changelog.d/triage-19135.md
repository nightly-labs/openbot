### Fixed

- The chat no longer shows the text that a Gemini (Antigravity), Grok, Cursor, OpenCode or other ACP
  agent writes before a tool step as an update. Some of these models write their internal reasoning
  there. The text is now in the steps of the reply, and a voice call does not read it aloud. Codex,
  Claude and Pi agents keep their short updates.
