### Added

- A task that an agent started with `start_task` can now report back to that agent with the new `report_to_agent` tool: a result, a blocker or a question. OpenBot delivers the report to the agent's own chat as a new turn that names the task and the kind. After such a report, the task sends no separate end report for that turn.
