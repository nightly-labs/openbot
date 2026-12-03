### Fixed

- A message with many photos now continues after the connection to the server drops. Before, the
  phone sent all photos again from the first one after each reconnect, so on a slow or unstable
  connection the message stayed at "0 of 6" and never arrived. Photos that arrived stay on the
  server, and the phone sends only the remaining photos.
- When two messages with files go to the same server, the second one now waits until the first
  upload is done. Before, the second message failed at once with "Wait for the current attachment
  to finish."
