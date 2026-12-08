### Fixed

- Connect Bitwarden on a server again. Bitwarden now refuses the old Bitwarden CLI that OpenBot
  installed, so the connection failed with "Could not sign in to Bitwarden on this server". OpenBot
  now installs Bitwarden CLI 2026.11.1 at the next connection. When Bitwarden refuses a CLI because
  it is too old, OpenBot now says so, instead of telling you to check the server address and the API
  key. The server must also be on the new version.
