### Fixed

- GitHub Copilot agents: when Copilot starts a message without OpenBot's tools, for example after a slow start or a restart, the message now fails with "ran this message without OpenBot's tools ... Try again." and the next message opens the session again. Before, the message and a routine run showed "succeeded" although the agent could not use its tools.
