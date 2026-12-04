### Fixed

- A Claude update no longer stops an agent just after its background command ends, while it is about
  to continue by itself. When an update must stop the background work of an agent, the agent now
  continues on the new version by itself and does not wait for a new message.
