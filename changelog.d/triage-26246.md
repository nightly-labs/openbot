### Fixed

- When OpenBot could not get an answer from the OpenBot service, an agent's Discord post or read
  failed with "The platform refused the call: unreachable" (or "unauthorized" or "http_500"). The
  agent then blamed Discord and checked the wrong things. Now the agent is told that Discord did not
  refuse the call, that it can try again in a few minutes, and that the computer that runs OpenBot
  must be online and signed in to OpenBot. On a joined server, the server must also be on the new
  version.
