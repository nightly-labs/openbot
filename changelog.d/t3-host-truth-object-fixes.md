### Fixed

- Fix two problems of the new session source of truth for remote servers, which is off in production.
  Before, a server could refuse new connections for about 2 s after a member removal, and a
  connection that started in another region could be refused for up to 5 min.
