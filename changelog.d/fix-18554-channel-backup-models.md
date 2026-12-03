### Fixed

- A channel task now moves to the agent's backup model when its model fails or reaches a usage limit, before
  work or after some work. Before, the task stopped on the model that failed and did not try the backups.
- A channel task that moves to a backup model keeps its assignment and its request. Before, the task could
  stop and wait for the user.
