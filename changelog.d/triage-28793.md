### Fixed

- A Codex agent with Workspace access answers again when your organization's Codex policy does not allow network access. Before, with Codex 0.176 or later, each message failed with "sandboxPolicy exceeds the built-in permissions. Select an allowed permission profile." Now the agent works without network access in its own commands, as the policy requires. When the policy also blocks the agent's other access, the chat says that your organization's Codex policy blocks it and what you can do. On a joined server, the server must also be on this version.
