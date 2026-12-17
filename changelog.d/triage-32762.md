### Fixed

- When a Marketplace app such as Apple apps cannot start because the `cafile` line in the `.npmrc`
  or `.bunfig.toml` file in your home folder names a certificate file that is missing or not valid,
  OpenBot now tells you which file it is and to correct or remove that line. Before, Connect showed
  only "The server stopped before it answered. It wrote: HTTPThread: could not find CA file", with
  no way to fix it. For an app on a joined server, the server must also be on the new version.
