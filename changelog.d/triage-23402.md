### Fixed

- When the Bitwarden CLI does not trust the certificate of a self-hosted Bitwarden or Vaultwarden
  server, the Bitwarden connector now says so and tells you how to trust it. When the certificate
  has expired, it tells you to ask the server owner to renew it. Before, it showed "Could not read
  Bitwarden" and told you to install the CLI, sign in and make a folder. TLS checks stay on.
