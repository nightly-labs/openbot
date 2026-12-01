### Fixed

- When Cursor cannot run the chosen model now, the chat says so and tells you to try again in a moment
  or to choose another model. Before, the agent's reply was only "Error: RetriableError:
  [resource_exhausted] Error", and a backup model did not take over.
