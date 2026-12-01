### Fixed

- Keep a server stable when a client that connects directly over WebSocket reads its events slowly
  while an agent's browser tabs change very quickly. The server now keeps only the newest browser tab
  and control state for that client, and sends it when the client has read the earlier events.
  Before, the server kept each browser state in memory for that client.
