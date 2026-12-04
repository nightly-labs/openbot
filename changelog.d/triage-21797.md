### Fixed

- An agent can fill a saved authenticator code from the Vault on two-step pages where the code box has
  the name "twofa", for example on Redmine. Before, OpenBot refused these boxes, told you that the agent
  selected the wrong field, and you had to type the code. The server must also be on the new version.
