### Fixed

- A message to a ChatGPT (Codex) agent that was idle for some time no longer fails with "thread … is
  closing; retry thread/resume after the thread is closed". OpenBot now waits until Codex has closed
  the idle chat, and then opens it again and sends the message. You do not have to send it again.
