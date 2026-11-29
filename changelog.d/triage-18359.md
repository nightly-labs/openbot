### Fixed

- Keep a Claude agent's background subagents running when the agent answers a teammate update or a
  routine run with nothing to report. Before, OpenBot could stop that quiet turn, and Claude Code
  then also stopped the running subagents, so the agent never finished the work it waited for.
  On a joined server, the server must also be on this version.
