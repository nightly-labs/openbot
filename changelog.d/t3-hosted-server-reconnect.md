### Fixed

- On a slow or lossy connection to a joined server, opening many chats at once no longer makes the
  connection drop and reconnect about once a minute. Before, the server closed the connection when
  its answers waited longer than 75 seconds to go out, and chats and lists failed with "The remote
  request timed out" after 15 or 60 seconds while their answers were still arriving. Now they wait
  while data arrives from the server, and fail after 15 seconds only when no data arrives. The
  server must also be on this version for the first part of the fix.
