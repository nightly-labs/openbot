### Fixed

- When the Proton Pass key expired or the account has no Pass Plus, an agent got only the OpenBot
  Vault logins and did not know that Proton Pass was missing. The agent now tells you that it
  could not read Proton Pass and that the Proton Pass page in Marketplace shows what to do. On a
  joined server, the server must also be on this version.
- When an agent finds no saved login for a site, it now offers a button to connect 1Password,
  Bitwarden or Proton Pass. It does not refuse with no next step.
