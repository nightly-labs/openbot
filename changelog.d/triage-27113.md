### Fixed

- "Compact now" works again on an agent that was idle for some minutes. Before, OpenBot had stopped
  the agent's provider in the background, and "Compact now" then showed "This agent cannot compact
  its context now." at once. Now OpenBot starts the provider again and compacts the chat. On a
  joined server, the server must also be on the new version.
