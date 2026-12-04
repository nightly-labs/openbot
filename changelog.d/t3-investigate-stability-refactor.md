### Fixed

- A server with many agents and a long queue now chooses the next turn faster. Before, OpenBot copied
  every agent and read the full delivery history of each agent each time it checked the queue, so
  the app and joined devices could stop responding for some seconds.
