### Fixed

- When an OpenCode agent or another agent that uses the Agent Client Protocol reads a file, runs a command or changes a file, the activity line no longer says "Coordinating with another agent…" or "Reviewing the other agent's response…" because the file path or the command text contains the word "agent", "message" or "send". It now says that the agent gathers information, runs a command or makes changes.
