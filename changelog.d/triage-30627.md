### Fixed

- An agent that sends work to a channel and still has open plan steps now waits for the channel
  result. Before, it started again by itself and wrote more "still waiting" messages. A new request
  to the agent still continues its own open steps while the channel works.
