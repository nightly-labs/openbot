### Fixed

- On Linux, when OpenBot crashes or the system stops it during an agent turn, the agent's process now
  stops too. Before, the old process continued the turn without you: each step that needed an
  approval failed with "Stream closed", it used tokens, and it wrote into the same chat as the agent
  that continued after the restart. macOS and Windows do not change. On a joined server, the server
  must also be on the new version.
