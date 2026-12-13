### Fixed

- When Gemini does not complete a Google sign-in in time, OpenBot now tells you what to do. If the
  browser said that the sign-in was received, Google did not answer Gemini: check the network
  connection and the proxy in Server settings > Providers > Gemini > Environment, then try again.
  Before, Connect and Add account showed only "The sign-in did not complete: Sign-in timed out. Try
  again.", also after the browser said that the sign-in was received. On a joined server, the server
  must also be on the new version.
