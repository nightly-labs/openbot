### Fixed

- Change an agent's provider at once when a routine message waits for a provider that is not
  downloaded or does not start. The waiting routine message then runs on the new provider. Before,
  the agent stayed on the old provider for up to 50 minutes, and Agent settings showed "The server
  could not complete this request".
