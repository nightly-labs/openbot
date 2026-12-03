### Fixed

- An agent can no longer send the same message to a teammate again while the teammate has not
  finished the first copy. Before, an agent could send the same message many times in a few
  seconds, and each copy started a new turn for the teammate and used model quota.
