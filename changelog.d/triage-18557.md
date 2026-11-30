### Fixed

- When OpenBot quits or installs an update before an agent message reaches its provider, the message goes back to the queue and starts after the restart. Before, it failed with "Codex App Server stopped." and the agent stayed idle.
