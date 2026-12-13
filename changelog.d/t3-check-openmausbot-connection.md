### Fixed

- Desktop and web clients could take many attempts to connect when a network blocked or delayed WebRTC. They now try an encrypted WebSocket connection after two seconds. **Update the host and Signal service to use this option.**
