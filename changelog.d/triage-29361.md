### Fixed

- A channel with a long history no longer freezes the app when it opens or gets a new message. Before,
  the app read every older message of the channel to count them, and the window, the browser tabs and
  the other chats stopped for up to several seconds each time. The first start after the update builds
  a small index of the channel messages one time, which can take a few seconds on a large database. On
  a joined server, the server must also be on the new version.
