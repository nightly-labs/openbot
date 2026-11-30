### Changed

- A webhook routine now takes a request body of up to 512 KiB. Before, the limit was 64 KiB, and
  Signal refused a larger request with 413. When the event data is longer than 60,000 characters,
  the agent gets the start of the data and the path of a file on the server that has all of it.
  The server must also be on this version.
