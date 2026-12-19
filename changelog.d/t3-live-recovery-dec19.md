### Fixed

- Account updates could stop if a connection opened without the first account update. OpenBot now tries again after 20 seconds.
- The desktop app could reconnect too soon when the service was busy. It now waits for the delay that the service requests.
- A slow reply could replace a newer server list. OpenBot now keeps the newer list.
