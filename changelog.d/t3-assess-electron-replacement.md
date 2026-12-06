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
- Changing agent access on one Vault login no longer freezes the app when the Vault has many logins.
  The app now updates only the changed row.
- The Files tab of an agent with a long list of files scrolls without stutter. The app now draws only
  the rows near the screen.
- The Chrome extension and mobile app cards in the sidebar stop their animation 5 seconds after the
  pointer stops in the sidebar. Before, the animation continued while the pointer stayed there, and
  the app used more CPU when you did nothing.

### Changed

- A server (server mode or a hosted server) no longer shows desktop notifications on its own screen.
  On a server without a notification service, these notifications could stop the server for up to
  100 seconds.
