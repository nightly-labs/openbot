### Fixed

- A Claude API key that you add while your Claude account is connected now connects at once. Before, its
  account could stay in an error state with "Claude request timed out: account/read", mostly on Windows,
  because OpenBot waited for a slow Claude CLI check that the saved key does not need.
