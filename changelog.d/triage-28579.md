### Fixed

- An agent that works in the tabs that you share from Chrome now waits when the connection to the
  extension drops for a short time, and continues in your Chrome when it comes back. Before, each
  drop of the connection made the agent say that no Chrome tabs were shared and move to the
  OpenBot browser. After a longer drop, the agent now learns that the connection dropped and can
  try again in your Chrome.
