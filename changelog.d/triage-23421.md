### Fixed

- OpenBot now finds an installed Kiro CLI (`kiro-cli acp`). It shows under "Found on this computer"
  in Providers, and its "Add" button opens the agent form with the command and arguments filled in.
  Kiro CLI is also in the "Start from" list when you add a custom agent. Before, OpenBot did not look
  for `kiro-cli`, so Kiro did not show in the model picker until you added it manually. A joined
  server finds Kiro CLI after it updates to this version.
