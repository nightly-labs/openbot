### Fixed

- When the connection service refuses the ticket of a server connection ("Remote ticket is invalid
  or expired"), the phone now starts a new connection session at the next try. Before, it asked
  again for the same session, and the error could come back for minutes.
