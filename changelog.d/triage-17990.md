### Fixed

- Stop agent now ends a turn that stays at "working" after Claude, Gemini or OpenCode already ended
  it without telling OpenBot. Before, Stop did nothing, and your next messages waited until you
  opened OpenBot again. On a joined server, the server must also be on this version.
