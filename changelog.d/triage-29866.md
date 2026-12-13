### Fixed

- End a GitHub Copilot turn when a tool step stays open with no progress for 30 minutes. This also
  applies to a custom agent that runs the `copilot` command. Before, a step that never ended, such
  as a Gmail call with no answer, kept the chat or the routine on "working" until you stopped it,
  and the agent's next messages and routine runs waited. Now the chat says that the step showed no
  progress for a long time, the routine run fails, and the next message starts. A step that sends
  output, and a card that waits for your answer, still keep the turn open. On a joined server, the
  server must also be on this version.
