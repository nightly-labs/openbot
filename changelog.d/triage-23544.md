### Fixed

- An agent now sees a Vault API key that you share with all agents, also when OpenBot cannot write
  its copy of that key for the agent. Before, one copy that OpenBot could not write hid the new key
  and each key after it, and saving the key again did not help.
