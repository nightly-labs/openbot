### Fixed

- An agent could get only "[redacted-unscanned]" from a tool, for example a GitHub issue list, a profile or a skill. This occurred when a saved password or key was in the result after a line break or another special character. Now the agent gets the full result, and the saved value is still hidden.
