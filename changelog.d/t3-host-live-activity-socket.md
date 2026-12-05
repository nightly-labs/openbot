### Changed

- A server can now send its iPhone Live Activity updates over the connection that it keeps open to
  the OpenBot account service, in place of one web request for each update. The account service
  turns this on with its `HOST_LIVE_PUSH` setting. Until then, and when the connection is not
  available, the server sends each update as before. A changed or revoked server credential now
  closes that connection.
