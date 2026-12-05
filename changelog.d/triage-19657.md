### Fixed

- When several agents asked the same busy agent for work, each requesting agent now gets its own
  result. Before, a request that came while the agent worked joined that turn: the requesting agent
  could wait forever, or get the result of another request. Now the request waits until the current
  turn ends and then runs in a turn of its own. On a joined server, the server must also be on the
  new version.
