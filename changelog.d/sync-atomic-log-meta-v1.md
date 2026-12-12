### Changed

- On a joined server, the chat and channel pages get their messages and their page data in one
  sync message. The page does not show a short state where the two do not agree, and the desktop,
  the web app and the browser extension subscribe to less data. The server must also be on the new
  version. With an older server, the app keeps the previous sync.
