### Fixed

- A Gemini (Antigravity) agent that starts subagents and then stops all of them in the same turn no
  longer keeps the computer busy after its reply. Before, OpenBot checked the agent's sessions every
  2 seconds for up to 30 minutes and kept the agent's process open, which could write gigabytes to
  the disk. On a joined server, the server must also be on this version.
