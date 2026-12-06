### Fixed

- When a Claude chat becomes too long during a long task, the agent now continues the task one time in the new Claude Code session, with the steps that it already did. Before, the request failed with "This chat became too long for Claude… Try again.", and delegated or overnight work stopped until somebody sent the request again.
