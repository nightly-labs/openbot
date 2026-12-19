### Fixed

- When the Vault is closed, for example because the Keychain did not give its key, an agent now
  tells you that the Vault is closed and that Server settings > Vault shows what to do. Before, the
  agent got an empty key list with no reason, and asked again for a key that you had saved for all
  agents.
