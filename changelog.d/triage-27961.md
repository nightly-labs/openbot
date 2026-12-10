### Fixed

- When the model of a channel lead does not start in time to route a message, the channel now routes
  the message with one of the lead's automatic backup models. The lead keeps its own model. Before, the
  channel showed only "Routing failed. Choose a member or try again.", also when the lead had backup
  models. When no backup model starts either, the channel now says "The lead's model did not start in
  time. Try again, or choose a member." On a joined server, the server must also be on this version.
