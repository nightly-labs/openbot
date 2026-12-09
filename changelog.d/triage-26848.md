### Fixed

- Show a Grok agent that stopped at its Grok usage limit as waiting for the limit. The sidebar now
  shows the usage-limit sign with the reset time. When another model can take the message, the chat
  also shows the usage-limit card, where you can wait or send the message to that model. Before, the
  agent looked normal and its message only stayed in the queue.
- For an agent on a joined server, the server must also be on this version for this fix.
