### Added

- Agents can now list agent-started tasks with `list_tasks` and permanently delete finished tasks with `delete_task` (including another local agent's finished tasks when `agentId` is given) to keep `openbot.db` from growing with archived tasks.
- New databases enable SQLite `auto_vacuum = INCREMENTAL`, and deleting tasks or running scheduled retention maintenance incrementally reclaims freed database pages.
