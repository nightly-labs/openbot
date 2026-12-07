### Fixed

- A routine of a Claude agent with "Workspace only" access now fails with a plain reason when Claude
  cannot use a sandbox on the computer, such as on Windows. Before, each run failed with "Unknown
  Claude thread" and a different id. The reason tells you to choose Full access or another provider
  in the agent settings.
