### Fixed

- A Marketplace app that starts a local server with `npx`, such as Obsidian, no longer starts with the
  Node.js of the computer while OpenBot still downloads its own runtime. Before, on a computer or server
  with Node.js older than 24, Connect Obsidian showed "Invalid regular expression" and the app did not
  start. Now the app waits for the runtime, OpenBot starts the download again when it is missing, and
  Connect tells you to wait a minute and try again. For an app on a joined server, the server must
  also be on the new version.
