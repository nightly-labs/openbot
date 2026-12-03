### Fixed

- After an agent's model reached its usage limit and a backup model continued the work, the agent
  gets the summary of the stopped work only one time. Before, each message that had come in during
  the stopped turn started its own turn with the full summary again, so the agent used more of your
  usage and could treat a new reply as the old task. On a joined server, the server must also be on
  this version.
