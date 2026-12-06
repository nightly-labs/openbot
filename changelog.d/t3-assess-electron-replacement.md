### Fixed

- The app could stop for a short time while an agent wrote a long reply, because it saved the
  database file to disk on its main thread. It now does this in the background.
- The app could stop for a moment when it removed old chat activity. It now removes it in small
  parts.
- The app no longer reads the provider sign-in files on its main thread every 2 seconds while a
  provider waits for sign-in.
- The app starts faster when it has many chats, because it reads less data to recover unfinished
  turns.
- A server answers Team API requests with less work.
- Opening a chat does less style work. A style rule of the top row made the app check the full
  window again after each change, which made long pauses when you opened a chat.

### Changed

- A server (server mode or a hosted server) no longer shows desktop notifications on its own screen.
  On a server without a notification service, these notifications could stop the server for up to
  100 seconds.
