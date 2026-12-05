### Fixed

- A new request from another agent to a busy Grok agent now waits in the queue and runs in its own
  turn, also when the agent's "While working" setting is "Steer". Before, the request went into the
  running turn. When an approval in that turn was declined, the request was lost, and the sending
  agent got a "blocked" note. A message that you send to a busy Grok agent still goes into the
  running turn.
