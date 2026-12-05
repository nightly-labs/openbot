### Fixed

- A joined server no longer stays on "Reconnecting" with "WebRTC failed." while its connection still works. The
  app now checks the connection after such an error and shows the server as connected again, so the chat loads
  new messages and marks them as read without a click on Retry.
