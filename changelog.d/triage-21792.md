### Fixed

- When OpenBot opens, a provider that no agent uses no longer shows an error message if it cannot
  start. Before, for example, a user with Hermes installed but only Claude agents saw "Internal
  error: Gateway inaccessible: service_disabled" each time OpenBot opened. The error still shows in
  Settings > Providers. On a joined server, the server must also be on the new version.
- When Hermes cannot start its background service, OpenBot now says this in plain words. On
  Windows, when the Hermes background task is turned off, it tells you how to turn it on again.
