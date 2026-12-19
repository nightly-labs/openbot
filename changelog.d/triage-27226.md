### Fixed

- Keep a Hermes turn open while Hermes compresses a long chat. Before, OpenBot ended the turn after 5
  minutes with "Hermes stopped responding", and each new try failed the same way. Now OpenBot waits up
  to 12 minutes before it says that Hermes stopped responding.
