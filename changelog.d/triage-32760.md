### Fixed

- Codex agents: the Stop button of a chat and "Stop all agents" now also end the commands that the stopped turn started, with their child processes. Before, a command continued to run and write files after the turn stopped. A server or other command that an earlier turn started keeps running. On a joined server, the server must also be on the new version.
