### Fixed

- An update of the Signal service no longer stops connections for up to a minute at the end of the
  update. Before, a server with many saved sign-ins could stop answering for 30 s or more, and a
  Discord bot could answer each message two times for some minutes.
