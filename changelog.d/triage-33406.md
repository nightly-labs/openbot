### Fixed

- Codex agents: when an agent stops the work of another agent, the commands that the stopped turn started now also end, with their child processes. Before, a command continued to run after the stop. Independent background commands and commands from earlier turns keep running. On a joined server, the server must also be on the new version.
