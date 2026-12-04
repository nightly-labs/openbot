### Fixed

- A workflow step after a condition now waits for that condition when a prompt or an asset also
  feeds it. Before, the step started on each run, also when the condition took the other branch.
  A step that has only prompt and asset inputs runs as before. To run a step on both branches,
  connect both "Yes" and "No" to it. The server must also be on this version.
