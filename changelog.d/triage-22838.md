### Fixed

- An agent no longer opens a Vault login card for an address that is not a website, such as an SSH
  server. It tells you that the Vault keeps only website logins. Before, the card opened, and Save
  always failed.
- On a joined server, when a Vault card refuses a value that you typed, such as a website that is not
  a web address, the server sends the reason as a refusal. Before, it sent the refusal as an internal
  server error.
