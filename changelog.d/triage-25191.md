### Fixed

- An OpenCode agent no longer keeps an MCP app after you limit that app to other agents, turn it off
  or remove it. Before, the agent could still see and use the app, and with two accounts of one app
  it could get data from the wrong account. Now OpenBot restarts OpenCode when its agents are idle,
  and the agent gets only the apps that it may use.
