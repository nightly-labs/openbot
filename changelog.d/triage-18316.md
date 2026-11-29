### Fixed

- Keep a Claude agent on its backup account until the account's weekly limit really resets. Before,
  when the all-models weekly limit was full but the Opus or Sonnet weekly limit was not, the agent
  went back to the main account a few minutes later, hit the limit again and switched to the backup
  again, with its turn interrupted. The weekly usage now shows the weekly limit that blocks the
  account.
