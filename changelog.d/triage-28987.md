### Fixed

- When the channel lead cannot route a message because of an unknown provider error, the lead now
  answers the message itself. Before, the channel showed "The channel lead could not route this
  message" for each message and did not say why. When the provider also fails in the lead's own
  turn, the lead's error now shows the provider's reason. On a joined server, the server must also be
  on the new version.
