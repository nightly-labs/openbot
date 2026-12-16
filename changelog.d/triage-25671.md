### Fixed

- Agents: a side thread that an agent opened itself can now wait for a routine run or a local script
  event, as a side thread that you opened can. Before, the agent got the error "Open a wait in your
  own chat or in a side thread" and could not continue the work in that side thread. On a joined
  server, the server must also be on the new version.
