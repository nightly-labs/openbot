### Fixed

- Stop the warning "Codex is ignoring 1 unrecognized configuration setting" in the chat when ChatGPT
  uses Codex 0.156 to 0.161. OpenBot now sends the setting that gives subagents the OpenBot tools
  only to Codex 0.162 and later. On an older Codex, subagents that start without the chat history
  do not get the OpenBot tools, as before OpenBot 0.79.0.
