### Fixed

- Server settings > Transfer > Export no longer reads, counts or exports Python virtual environments (`.venv`, `venv`) and cache folders (`__pycache__` and test and lint caches) in the workspace files. Before, these folders made the agent list slow to load on a large workspace, and their files went into the export. `.git` and `node_modules` were already left out. The export now tells you when it leaves folders out. On a joined server, the server must also be on this version.
- When you open the Export page again while the server still reads the agents, the server no longer starts a second read.
- When the Export page cannot read the agents, it now shows a "Try again" button instead of "Reading your agents…".
