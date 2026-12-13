### Fixed

- Cursor agents that start at the same time now each run on their own model. Before, an agent could
  run a turn on the model of another Cursor agent that started a few moments later, with no error.
