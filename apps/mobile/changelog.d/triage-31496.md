### Fixed

- A webhook routine whose signing secret the server cannot read now says so under its signing
  secret. Before, for example after the server moved to a new Mac, the routine looked active, but
  the server rejected every request to it and the app showed no reason.
