### Fixed

- When a channel lead reaches its usage limit and moves to its backup model, the channel now routes
  the message on the backup model. Before, the channel could show "The channel lead could not route
  this message" and stop the message, although the lead could continue.
