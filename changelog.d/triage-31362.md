### Fixed

- An agent that asks a teammate for work no longer gets each "I wait for my background command" line
  as a new result. The teammate's waiting lines stay in the teammate's chat, and the agent that asked
  gets the result when the work ends. When the work stops, or the teammate writes no new line for
  10 minutes, the newest waiting line still goes to the agent that asked. On a joined server, the server must
  also be on this version.
