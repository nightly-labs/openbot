### Fixed

- A Codex chat continues after the model cannot read a sound in the chat, for example the sound of a
  video that a tool opened. Before, the chat stopped with "We couldn't read the audio input", and each
  later message in that chat failed the same way, also a text-only one. Now OpenBot starts a new Codex
  session with the chat history and tells you to try again. Only the server must be on this version.
