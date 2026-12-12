### Fixed

- Stop agent now ends a turn that stays at "working" after OpenBot lost the agent's provider session.
  Before, Stop did nothing, and the agent's queued messages waited until you opened OpenBot again.
  On a joined server, the server must also be on this version.
