### Fixed

- An SSH or PEM private key that is saved as an API key in the Vault now works in the agent's key
  file. Before, the file did not end with a line break, so `ssh` refused the key with "error in
  libcrypto". The key files of keys that are already in the Vault get the line break when OpenBot
  starts with the Vault open.
