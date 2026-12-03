### Fixed

- A Hermes agent with an automatic backup model now moves to its backup model when Hermes sends
  nothing for 5 minutes before it starts to answer, for example while it waits out a rate limit.
  Before, the turn stopped with "Hermes stopped responding" and the backup model did not start.
  The server must also be on the new version.
