### Fixed

- An agent now continues the message that it worked on when OpenBot quits or restarts for an update,
  as it already did after a crash. Before, agents on OpenCode, Gemini, Cursor, Kimi, Hermes and other
  ACP providers showed "The agent stopped." and did not continue. A request from another agent, a
  channel task and a routine run now get the same result as after a crash.
