### Fixed

- When OpenBot could not read the saved API key of a custom provider, for example after the system
  keyring changed, agents on its models said that the endpoint needs an API key, and OpenBot refused
  the key when you entered it again in Server settings → Providers. Now the turn error says that
  OpenBot cannot read the saved key and headers, and the key that you enter again is saved. On a
  joined server, the server must also be on the new version.
