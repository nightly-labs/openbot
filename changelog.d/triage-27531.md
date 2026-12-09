### Fixed

- When a provider did not offer an agent's model, the agent moved to its backup model with only the
  note "Provider error". The agent then stayed on the backup until a restart, and the app did not
  tell you. The note now says that the provider does not offer the model now, and that you can
  select the model in the agent's model menu to try it again.
