### Fixed

- When you sign in to a provider account again, OpenBot now ends the usage limit holds of that account at
  once, and agents can use its models again. Before, the account kept a red "0% left" badge until the old
  reset time. If the limit is still spent, the next message is refused and the hold comes back.
- The "0% left" badge of a held model now shows its reset time also when no agent uses that account.
  Before, the popover showed no reset time after you moved all agents to another account. On a joined
  server, the server must also be on the new version to show the reset time.
