### Fixed

- An agent no longer sends the same "I checked again" reply many times after it finished a request.
  When an automatic continuation only runs the same steps again with the same results, OpenBot ends
  the request. A server must also be on this version.
