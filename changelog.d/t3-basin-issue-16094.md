### Fixed

- A ChatGPT (Codex) agent now waits up to 60 seconds for a command-based MCP app to start, matching **Test connection**, and tries a failed MCP app again on your next message or right after **Test connection** succeeds. Before, slow command-based apps stopped after 30 seconds and an app that failed to start stayed missing for the rest of the chat. On a joined server, the server must also be on this version.
