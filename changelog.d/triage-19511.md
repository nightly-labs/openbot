### Fixed

- A webhook routine with an event type such as `message.received` now starts on events from
  AgentMail and other senders that put the event name in an `event_type` field. Before, these
  events showed "Ignored: other event type" in the routine history, and the routine did not run.
  On a joined server, the server must also be on this version.
