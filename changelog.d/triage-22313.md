### Fixed

- When OpenBot restarts or crashes while an agent works on your message, the agent now continues
  the work by itself after OpenBot starts again. The chat shows "OpenBot restarted before the agent
  finished. The agent continues." OpenBot tells the agent to check what it already did before it
  does an action again. When a second restart stops the same message, the agent does not try again,
  and the chat shows "OpenBot restarted before the agent finished. Send a message to continue."
  Before, the chat stopped after the agent's last line with no notice, so the agent looked idle and
  finished. On a joined server, the server must also be on the new version.
