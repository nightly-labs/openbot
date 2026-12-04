### Fixed

- When an agent moved to its backup model because its main model reached a usage limit, signing in
  to that provider again now lets the agent go back to its main model. Before, the agent stayed on
  the backup model until the old reset time, also after you connected the provider again. If the
  provider still says that the limit is reached, the agent moves to the backup model again. The
  computer, or the joined server, must be on the new version.
