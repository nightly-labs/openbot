### Fixed

- On Windows and Linux, Access no longer shows Workspace only for agents whose provider can use it on
  macOS only, such as Antigravity and Pi. Before, the Access menu and the agent settings that agents
  read showed it, but saving it failed with "Workspace only is available for this provider on macOS
  only". An agent that already has Workspace only still shows it.
