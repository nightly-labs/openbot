### Fixed

- A Gemini (Antigravity) agent's long command, such as a large download, now keeps running when it
  writes no output for 30 minutes. Before, OpenBot stopped the idle session and the command with it.
  The command can run for up to 4 hours.
