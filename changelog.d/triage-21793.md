### Fixed

- After a restart, a group-chat message that was in progress no longer blocks the agent's next group-chat work.
  OpenBot now closes it when the agent's provider is ready, in the same way as in the agent's own chat. On a
  joined server, the server must also run this version.
