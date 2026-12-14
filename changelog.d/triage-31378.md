### Fixed

- An Antigravity agent can now create several agents at the same time. Before, when it created
  them in parallel, only the first one was made, and the others failed with "Remove unsupported
  profile fields".
- When an agent sends a field that a tool does not take, the error now names that field, so the
  agent can correct the call.
