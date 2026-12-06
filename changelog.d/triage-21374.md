### Fixed

- A Claude agent that reaches the weekly plan limit now keeps its model when extra usage is on for the
  account and credit is left. Before, OpenBot moved the agent to its backup model and held the model
  until the weekly reset, also when Claude still answered on extra usage. The message box shows
  "Using credits" while the agent works on extra usage. When the agent runs on a joined server, the
  server must also be on the new version.
