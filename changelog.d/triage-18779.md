### Fixed

- When the first Claude account has no Claude login and uses your saved Anthropic API key, it now
  shows as "API key" in Providers, in the model picker and in backup models. Before, it showed as
  "Account 1", so the key that you added seemed to be missing. An agent that sets the API key
  account as a backup model now saves it. Before, it got "This Claude account is not on this
  computer. Refresh and try again." A joined server shows the new name when it runs this version.
