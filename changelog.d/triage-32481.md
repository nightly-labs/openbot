### Fixed

- Linux: when a Claude agent with Workspace only access cannot start its sandbox, for example in a Docker container, the chat now shows a warning that tells you to choose Full access or another provider, also when the failed command is a search such as `grep`. Before, the chat showed no warning when such a command failed with a `bwrap` error.
