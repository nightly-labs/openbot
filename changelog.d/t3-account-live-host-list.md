### Changed

- The desktop app, the web app and the browser extension send fewer requests to the account
  service to get your server list. The desktop and web apps get it on the account connection that
  they keep open. The browser extension keeps the list for 15 minutes and loads it again sooner only
  after a sign-in or a server error.
