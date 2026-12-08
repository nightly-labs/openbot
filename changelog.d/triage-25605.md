### Fixed

- A message that you send to a busy Claude agent no longer makes it drop its task. Before, the
  message stopped the agent's running tools, and the agent read this as an order from you to stop.
  Now a running subagent continues in the background, and the agent answers your message and
  continues its work.
