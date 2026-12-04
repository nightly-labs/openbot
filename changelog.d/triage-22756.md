### Fixed

- When an OpenCode model writes a reply that is longer than its output limit three times after the
  agent started to work, an agent with backup models set to Automatic now continues the same work on
  its first ready backup model. Before, the turn stopped with an error, and you had to choose another
  model and send the message again, which could repeat the work.
