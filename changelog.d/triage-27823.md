### Fixed

- An agent that sends the same message to another agent several times in one turn now sends it
  once. Before, a model that repeated the call could send up to 21 copies in a few seconds. On a
  joined server, the server must also be on the new version.
