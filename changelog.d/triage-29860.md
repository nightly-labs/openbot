### Fixed

- When a proxy stopped part of a page in the OpenBot browser, such as the scripts of a Google
  sign-in, the page stayed on a loading screen, and the agent got only a raw error code. The agent
  could then guess a wrong cause, such as an ad blocker. Now the agent is told in plain words that
  the proxy of the computer or of the browser profile does not answer, so it can tell you what to
  check. On a joined server, the server must also be on the new version.
