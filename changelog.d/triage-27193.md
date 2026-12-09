### Fixed

- Move an Antigravity (Gemini) agent to its automatic backup model as soon as Google says that the
  quota is used up. Before, when Antigravity kept the turn open after its quota message, the agent
  stayed "working" for 15 minutes and then stopped with "Gemini stopped responding", and no backup
  took over. On a joined server, the server must also be on the new version.
