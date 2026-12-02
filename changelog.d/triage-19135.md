### Fixed

- In the Natural response style, the chat no longer shows the text that a Gemini (Antigravity), Grok,
  Cursor, OpenCode or other ACP agent writes before a tool step as an update bubble. Some of these
  models write their internal reasoning there. The text is now in the collapsed steps of the reply,
  and a voice conversation does not read it aloud.
  Codex, Claude and Pi agents keep their short updates. The text before a question card stays
  visible.
