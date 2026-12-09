### Fixed

- Show "Cursor lost its connection. Send your message again." when Cursor stops a turn with "Connection
  stalled" or "HTTP/2 keepalive ping timed out". Before, the agent's reply showed only this error
  text, and an agent that sent a request to a teammate got the error text as the answer. Now the turn
  fails, and the agent that sent the request gets a note that it can send the request again. On a
  joined server, the server must also be on the new version.
