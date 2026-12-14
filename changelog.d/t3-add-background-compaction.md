### Changed

- A Codex agent with an OpenAI sign-in now prepares the summary of a long chat while it works. When
  the chat gets too long, the agent uses that summary and continues. Before, the agent stopped and
  you waited on "Compacting context" until Codex had written the summary.
