### Fixed

- A server could stop reconnecting if its credential changed during an account service outage. It now tries again when the service cannot verify the change.
- A failed sign-in notice check could interrupt an existing connection. The service now checks for notices before it opens a new connection.
- The app could request access tokens too often when the service was busy. It now waits for the delay that the service requests.
- The app could keep using an old access token after the service refused to renew it.
- A delayed reply after sign-out could prevent a new session from getting an access token for one hour.
