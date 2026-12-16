### Fixed

- You can now paste an SSH private key in the API key field of the Vault and of the agent's key
  request card, on the desktop and in the web client. An agent can use the saved file with
  `ssh -i`. Before, the field removed the line breaks and the file had no final line break, so
  `ssh` refused the key. Paste a key that you saved before again. The server must also be on the
  new version.

### Security

- A line of a saved multi-line key, such as one line of an SSH private key, is now masked in agent
  replies, logs and posts, as the full key is.
