### Added

- OpenBot now finds an installed fx (`fx acp`), the coding agent from Vercel Labs. It shows under
  "Found on this computer" in Providers, and its "Add" button opens the agent form with the command
  and arguments filled in. fx is also in the "Start from" list when you add a custom agent. Sign in
  with `fx login` in a terminal first. A joined server finds fx after it updates to this version.

### Fixed

- Two chats with an fx agent in the same folder now work at the same time. Before, the first chat
  could fail with "Session is not active". OpenBot also starts a new session when fx no longer has
  the saved one. On a joined server, the server must also be on this version.
