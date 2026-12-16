### Fixed

- The "Thought for" time of a reply on the phone counted the time that a message waited in the queue
  before the agent started. A server now sends the time when each turn starts, and the phone counts
  from it. The server must also be on this version.
