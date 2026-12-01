### Fixed

- An MCP app or provider sign-in that you start on the phone now continues when you come back from
  the browser. Before, if the connection to the server needed a moment to come back, the sign-in
  stopped with "The selected server is offline." and the field to paste the address was gone. Now
  the app tries again, and stops the sign-in only when the server stays unreachable for 60 seconds
  while the app is open (#18412).
