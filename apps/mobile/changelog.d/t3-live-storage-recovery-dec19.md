### Fixed

- The app could request access tokens too often when the service was busy. It now waits for the delay that the service requests.
- The app could keep using an old access token after the service refused to renew it.
- A delayed reply after sign-out could prevent a new session from getting an access token for one hour.
