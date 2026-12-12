### Fixed

- A Pi agent on Inception, DeepSeek or OpenRouter can now start background subagents with `pi-subagents`. Before, each background subagent stopped with "Model not found" or ran with no key, because only the main Pi process had the provider and its key. OpenBot now asks `pi-subagents` to load its provider extension in each subagent of the chat. The extension reads the key from a private file that exists only while the chat's Pi process runs. The key is no longer in the Pi process environment. On a joined server, the server must also be on the new version.
