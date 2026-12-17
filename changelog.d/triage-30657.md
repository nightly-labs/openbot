### Fixed

- Stop works again on an agent with Workspace only access when OpenBot has lost the agent's own
  process. Before, Stop showed "has no process running for this agent", and the agent stayed
  "working" with its approval card. Now the turn ends as stopped, the card goes away, and the next
  queued message starts.
