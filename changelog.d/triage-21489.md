### Fixed

- An agent that changes its own account during its work now gets the new account when the turn
  ends, also when it changes its model in the same turn. Before, the model change removed the
  waiting account change without a message, so the agent stayed on the old account. The model
  change now waits for the end of the turn too, and both land together.
