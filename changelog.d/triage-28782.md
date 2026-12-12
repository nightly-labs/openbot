### Fixed

- A Pi agent on a custom endpoint model can now start background subagents with `pi-subagents`. Before, each background subagent stopped at once with "Model not found", because the custom endpoint was known only to the main Pi process. OpenBot now asks `pi-subagents` to load its endpoint extension in each subagent of the chat, also for agents with their own extension list. The extension reads the endpoint from a private file that exists only while the chat's Pi process runs. OpenBot does not change the Pi settings. On a joined server, the server must also be on the new version.
