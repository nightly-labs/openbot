### Fixed

- When an agent gives parts of your request to its teammates, it now checks each teammate answer
  against your request and continues the work that is not done. Before, after a teammate answered,
  the agent could say that a long task was complete when only some of it was done, and it stopped
  until you sent a new message.
