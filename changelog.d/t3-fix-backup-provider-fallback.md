### Fixed

- Move an agent to its next backup model when a backup model says that its quota is used up, for
  example "You exceeded your current quota". Before, some providers showed this text as an error and
  the agent stopped before it tried the other backup models.
