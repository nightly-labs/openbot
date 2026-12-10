### Added

- An agent can read the shared history of a channel for a time window only, or for some requests
  only, and can leave requests out. An agent that sends a request to a channel can limit the earlier
  messages that the members get to such a window, for example one day of messages for a daily audit
  that must not see private threads.
