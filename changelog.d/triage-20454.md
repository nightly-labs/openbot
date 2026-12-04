### Fixed

- A message that you send while an agent works on a request from another agent now waits in the queue
  and gets its own reply when that work ends. Before, OpenBot added it to the other agent's request, and
  the agent sometimes answered only the other agent, so your message got no reply and no notice. You
  can still click Steer on the waiting message to send it into the running work. On a joined server,
  the server must also be on this version.
