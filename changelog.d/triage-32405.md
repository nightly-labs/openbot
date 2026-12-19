### Fixed

- Channels: when an agent's turn failed at the moment it started, the agent no longer stays busy in that channel. Before, its next tasks in the channel waited until you restarted OpenBot, and Stop or Cancel did not help. Now the task shows the failure, and Stop or Cancel frees the agent at once.
