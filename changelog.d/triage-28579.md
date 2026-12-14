### Fixed

- An agent that works in the tabs that you share from Chrome now waits when the connection to the
  extension drops for a short time, and continues in your Chrome when it comes back. Before, a drop
  of more than 10 seconds made the agent say that no Chrome tabs were shared and move to the
  OpenBot browser, also when your tabs were still listed. After a longer drop, the agent now learns
  that the connection dropped and can try again in your Chrome.
