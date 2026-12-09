### Fixed

- Stop an agent that needs your decision when its plan still has open steps. Before, the agent
  continued by itself and wrote the same "blocked" message again. Now OpenBot checks the answer
  first: when the agent waits for you, the plan stops and you can answer. When the agent can still
  do work, the plan continues as before.
- For an agent on a joined server, the server must also be on this version for this fix.
