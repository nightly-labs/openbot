### Fixed

- When a Claude plan sign-in stopped working, agents on the default Claude account changed to a saved
  Anthropic API key with no warning, and the key's API credit paid for their turns. Now the default
  account shows that the sign-in stopped and asks you to sign in to Claude again, and its agents do
  not use the key. Agents on the "API key" account continue to use the key. The default account
  still uses the key when Claude was never signed in, or after you select Disconnect for it in
  Settings.
