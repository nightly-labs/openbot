### Fixed

- A routine no longer stays off after a run that paused it and then answered only "[[no-update]]".
  Before, the run ended in silence with the routine off, and the routine stopped again each time
  you turned it on. Now the routine stays on, as it does when the run ends with nothing to report
  in the usual way. A run that stops its routine because its task is done still tells you so in
  the chat. On a joined server, the server must also be on this version.
