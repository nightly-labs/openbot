### Fixed

- A GitHub Copilot custom agent answers again after a turn that stopped responding, and after its chat was idle for some time. Before, each new message could fail with "Session … is already loaded" until you restarted OpenBot. Each open Copilot chat now runs in a Copilot process of its own. On a joined server, the server must also be on this version.
