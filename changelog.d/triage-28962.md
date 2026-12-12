### Fixed

- When OpenBot could not read the saved API key of a custom provider, for example after the system
  keyring changed, OpenBot refused the key when you entered it again in Server settings → Providers.
  Now the key that you enter again is saved. Agents that run on OpenCode also say that OpenBot
  cannot read the saved key and headers, not that the endpoint needs an API key. On a joined server,
  the server must also be on the new version.
