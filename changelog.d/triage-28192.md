### Fixed

- Route channel messages when a Claude lead gets its API address from the agent folder's Claude
  settings. Before, the Coordinator ignored that address and could use a different one from the
  computer's settings. Then it said that the lead's sign-in expired, although the lead's own replies
  worked.
