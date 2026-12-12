### Fixed

- Stop showing "ended the turn with no answer. Send the message again" when a custom ACP agent, such as
  a relay that sends work to a webhook, ends its turn with an open plan step and then has nothing to
  add when OpenBot continues it. Before, you got a retry warning for a message that the agent already
  accepted, and sending it again could start the same job twice. Now the chat shows "The agent stopped
  with open steps in its plan. Send a message to continue." On a joined server, the server must also
  be on the new version.
