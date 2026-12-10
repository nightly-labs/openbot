### Fixed

- When the network blocks GitHub Copilot, the GitHub Copilot provider now says "GitHub Copilot
  cannot connect to its service. Check your internet connection, then try again." Before, it showed
  a raw technical error, and after a Copilot CLI update it said "The new version did not start",
  as if the new version was broken. On a joined server, the server must also be on the new version.
