### Changed

- The desktop app and the web app show a joined server as offline as soon as the account service
  reports that its host went offline, and try to connect less frequently until it comes back. When
  the host comes back online, the app connects again in less than 1 second. The server must also be
  on the new version.
