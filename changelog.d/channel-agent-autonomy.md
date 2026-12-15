### Added

- Agents can delete a channel with the new `delete_channel` tool. It removes the channel with its
  tasks and history, and it refuses the channel of the agent's current task and a channel that has
  unfinished work.

### Changed

- Agents can create and change channels without a direct request from you. `create_channel` and
  `update_channel` now work in routine runs, in channel tasks and for messages from team members,
  as the other agent tools do.
