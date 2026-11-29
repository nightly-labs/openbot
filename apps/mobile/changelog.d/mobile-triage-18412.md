### Fixed

- An MCP app or provider sign-in that you start on the phone now continues when you come back from
  the browser. Before, if the connection to the server needed a moment to come back, the sign-in
  stopped with "The selected server is offline." and the field to paste the address was gone. Now
  the app tries again for up to 60 seconds before it stops the sign-in (#18412).
