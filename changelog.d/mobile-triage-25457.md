### Fixed

- When the connection service refuses the ticket of a joined server ("Remote ticket is invalid or expired"), the web client and the browser extension now start a new connection session at the next try. Before, they asked again for the same session, and the error could come back for minutes.
