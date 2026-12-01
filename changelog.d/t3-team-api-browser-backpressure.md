### Fixed

- Keep a server stable when a joined client reads its events slowly while an agent's browser tabs
  change very quickly. The server now keeps only the newest browser state for that client, and sends
  it when the client has read the earlier events. Before, the server kept each browser state in
  memory, and a long burst could stop the server.
