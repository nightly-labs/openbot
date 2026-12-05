### Changed

- The desktop app and the web client now load the provider accounts of a joined server again only
  when the server says that the accounts changed, and only the lists that changed. Before, they
  loaded all the account lists again after each status or agent update of the server. To get this, the server must also be on the new
  version. With an older server, the apps load the accounts as before. When a load fails, the apps
  keep the last lists and try again.
