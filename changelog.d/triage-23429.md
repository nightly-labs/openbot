### Fixed

- With a large chat history, the OpenBot window no longer stops for some seconds while OpenBot
  removes old records in the background, also while agents work. OpenBot now does this cleanup in
  small steps with a short rest after each step. Before, it did all of the cleanup at one time,
  about 1 minute after start and then every 6 hours, and the window and the message box did not
  respond until it was done. On a joined server, the server must also be on this version.
