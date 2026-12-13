### Fixed

- When a Claude plan sign-in stopped working, agents on the default Claude account changed to a saved
  Anthropic API key with no warning, and the key's API credit paid for their turns. Now the default
  account asks you to sign in to Claude again, and the agents do not use the key. The key is still
  used when Claude was never signed in, or after you sign out of Claude in OpenBot.
