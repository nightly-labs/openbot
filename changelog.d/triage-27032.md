### Fixed

- A Hermes agent can use its tools again in a message that you send while OpenBot reads its chat
  history. Before, a long history read could block every tool of the agent with "History replay
  cannot execute tools.", and a channel lead could not give tasks to its members. Now a message
  starts as soon as Hermes has opened the chat. If Hermes does not open it in time, the message
  does not start, and the chat tells you to send it again.
- For an agent on a joined server, the server must also be on this version.
