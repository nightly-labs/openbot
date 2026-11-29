### Fixed

- Joined servers over WebRTC no longer stay stuck on `signal/host_unavailable` when a Signal error marks the server offline while the WebRTC transport remains active; automatic reconnect and Signal recovery now probe the live connection, restore online state if it is healthy, or tear it down and reconnect if it is not.
