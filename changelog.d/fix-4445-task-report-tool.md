### Added

- Let a task that an agent started send a result, a blocker or a question to the agent's own chat
  while it still works, with the new `report_to_agent` tool. The agent gets it in a new turn,
  marked with its kind. Its final answer still comes as a task report when its turn ends.
