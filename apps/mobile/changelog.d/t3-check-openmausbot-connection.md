### Fixed

- The phone could take many attempts to connect when a network blocked or delayed WebRTC. It now tries an encrypted WebSocket connection after two seconds. **Update the host and Signal service to use this option.**
