### Fixed

- A workflow step that has a second trigger, a prompt or another finished step as an input no longer
  runs again on each loop round when the condition before it chooses the other branch. Before, such a
  run could go around the loop until you stopped it.
