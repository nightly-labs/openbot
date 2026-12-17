### Fixed

- When a server offers only private network addresses (Tailscale or the same Wi-Fi), and the phone
  cannot reach them, the app now says so and tells you how to connect. Before, it
  said that a firewall, VPN or proxy blocked the connection.
- The support log no longer names Mullvad for each VPN with an address from 10.64.0.0 to
  10.127.255.255, because other VPNs use these addresses too. It now shows the address range.
- The support log now shows how many Tailscale and private network addresses the phone and the
  server offered for a connection.
