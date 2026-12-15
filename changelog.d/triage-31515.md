### Fixed

- The background subagents of a Claude agent no longer stop when a new message comes in after a
  usage limit, at the time the agent goes back to its own account or model. The agent now stays on
  the current account until the background work ends, and then goes back. A move at a usage limit
  still happens at once. A joined server must also be on this version.
- When an agent moves to a new session, its saved work steps from Claude now show a finished step as
  completed, not as still in progress. So the agent no longer thinks that finished work still runs.
