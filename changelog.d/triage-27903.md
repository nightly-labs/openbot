### Fixed

- "Sign in on this computer" for a server's browser tab now also sends the sign-in of the other
  subdomains of the same site, for example `manager.line.biz` when the tab showed
  `account.line.biz`. Before, the server tab stayed signed out on those pages after Done. The
  sign-in window, the takeover card text about what OpenBot sends, and the message after Done name
  the whole site. The server must also be on the new version; an older server keeps the old
  behavior.
