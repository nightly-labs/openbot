### Fixed

- Move a Gemini agent to another Gemini model when Gemini refuses its model two times in a row,
  also when Gemini still lists that model. Before, an agent on Gemini 4 Neon could fail each message
  and routine run for hours with "Gemini does not offer Gemini 4 Neon now", and a new Gemini agent
  could start on that model. Now the agent switches and the chat says so, a new agent starts on a
  model that works, and the agent goes back to its model after a wait when Gemini offers it again.
  On a joined server, the server must also be on the new version.
