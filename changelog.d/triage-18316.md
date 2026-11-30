### Fixed

- Keep a Claude agent on its backup account until the account's weekly limit really resets. Before,
  when the all-models weekly limit was full but the Opus or Sonnet weekly limit was not, the agent
  went back to the main account too early, hit the limit again and switched to the backup again.
