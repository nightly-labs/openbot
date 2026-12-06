### Fixed

- Show a warning in the chat when a custom agent does not connect to OpenBot's tools. Before, the
  agent answered without them, and channel hand-offs and quiet routine runs failed with no reason.
  For an agent that runs in WSL, the warning tells you to set WSL networking to Mirrored.
