### Fixed

- An agent no longer opens a Vault login card for an address that is not a website, such as an SSH
  server. It tells you that the Vault keeps only website logins. Before, the card opened, and Save
  failed with an error code.
- When the Vault refuses a value that you typed on a Vault card on a joined server, the chat shows the
  reason, and the card stays open so that you can correct it. Before, the server reported it as an
  internal error.
