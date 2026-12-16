### Fixed

- Move a message to the next backup model when the agent's model does not answer before the message
  starts, for example after a usage limit moved the agent to Grok. Before, the message failed with
  "Grok did not answer in time", the agent stayed on that model, and each new message failed too.
