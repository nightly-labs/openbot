### Fixed

- Hermes agents no longer lose a Vault, question or approval card after 30 seconds. Hermes stops each
  OpenBot tool call at 30 seconds, so OpenBot now tells the agent after 15 seconds that the card stays
  open, and the agent waits for your answer instead of asking again. An answer after that time comes
  to the agent as a new message.
