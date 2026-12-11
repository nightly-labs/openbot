### Fixed

- When the connection service refuses the ticket of a joined server ("Remote ticket is invalid or expired"), the desktop app now starts a new connection session at the next try. Before, it asked again for the same session, also after a restart of the app, and the error stayed until you signed out.
