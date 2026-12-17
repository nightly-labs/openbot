### Fixed

- Sign in to an MCP server or a Marketplace app of a joined server from openbot.run/app without
  copying an address. Before, the browser went to a `127.0.0.1` address after the sign-in, showed
  "connection refused", and you had to paste that address into OpenBot. Now the sign-in returns to
  an OpenBot page that gives it to your OpenBot tab. If no OpenBot tab is open in that browser, the
  page shows the address to copy. A server that does not accept this address still uses the old
  address and the paste field. The joined server must also be on the new version.
- A sign-in address that you paste in a chat now finishes the sign-in. The agent gives it to the
  waiting sign-in. Before, the agent opened the address itself and got "OpenBot on this computer is
  not waiting for this sign-in".
- An MCP sign-in now waits 10 minutes for you, not 5.
- When you paste the address of an earlier sign-in, the web app now says that the address is not
  from this sign-in. Before, it said that the address was not valid.
