### Fixed

- A Gemini (Antigravity) chat whose images go over Gemini's 24 MB limit no longer fails on each
  message with "Gemini stopped because of an error". OpenBot now starts a new Gemini session with
  the chat history, without the old images, and says that the chat became too large. A message that
  had not started any work runs again by itself.
