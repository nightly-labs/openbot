### Fixed

- You can now paste an SSH private key in the API key field of the Vault and of the agent's key
  request card, on the desktop and in the web client. An agent can use the saved file with
  `ssh -i`. Before, the field removed the line breaks and the file had no final line break, so
  `ssh` refused the key. A key with Windows line breaks, spaces at the end of a line or empty lines
  at the start or end also works. The server must also be on the new version.
- **If you saved an SSH private key in the Vault before, paste it again.**

### Security

- Each line of a saved multi-line key, such as one line of an SSH private key, is now masked in
  agent replies, logs and posts, as the full key is. This includes a short last line and the
  encryption values of a PEM key.
