### Fixed

- Gmail and other Google apps: when an agent tries an action that the OpenBot Google sign-in cannot
  allow, such as making a Gmail filter, the app stays connected and the agent tells you to do the
  action in Gmail on the web. Before, the app asked you to sign in again, and Google blocked each
  new sign-in with "This app is blocked" until you disconnected the app. A Gmail app that is stuck in
  this state works again after the update. On a joined server, the server must also be on the new
  version.
