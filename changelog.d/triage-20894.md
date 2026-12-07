### Fixed

- On a small server, an agent that waits for your answer or approval no longer stops the other agents.
  Before, two agents with open question or approval cards used all the turn slots of a server with
  5 GB of memory or less, and all other messages stayed in the queue. The server must also be on this
  version.
