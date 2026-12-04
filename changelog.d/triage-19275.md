### Fixed

- An agent that answered another agent and then had a provider error or reached a usage limit no
  longer answers a second time on its backup model. The backup model takes the next message. When the
  agent sent other messages but no answer, the backup model now knows which messages it already sent.
