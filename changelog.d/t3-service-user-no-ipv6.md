### Fixed

- Hosted servers: OpenBot and its agents now connect to all services over IPv4. Before, only Google
  services used IPv4, from a fixed list of Google addresses. A new Google address, or another provider
  that also put the IPv6 address of a server in the Netherlands in another country, could refuse each
  request with a location error. An existing server gets the fix when the hosting team updates it.
