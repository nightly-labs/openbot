### Fixed

- When a server accepts connections only on its private network (Mobile Connect > How devices
  connect > Private network), a desktop or web client that is not on that network now says so, and
  tells you how to connect. Before, it said that a firewall, VPN or proxy blocked the connection.
- The server log now has a line when a device cannot connect to it. The line shows which kinds of
  network addresses each side offered and if the private network mode is on. Before, a failed
  connection left no line in the server log.
