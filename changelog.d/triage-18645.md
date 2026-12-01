### Fixed

- When Devin, OpenCode or another agent program does not open a chat again within 5 minutes, the
  message or routine run fails with "did not open this chat in time … Send the message again.", and
  the next message tries again. Before, the routine showed as running for hours and its prompt never
  reached the agent, when the same program was busy with another chat or wrote log lines. Only a new
  message or a restart ended it. The computer or server that runs the agent must also be on this
  version.
