### Fixed

- On a joined server, a sign-in for a password-protected site in the browser that arrives after the
  site stopped asking now shows "This site no longer asks for a sign-in. Reload the page to try
  again." as a normal result. Before, the server reported it as a server failure
  (`host/500/team_api_error`). The server must also be on the new version.
