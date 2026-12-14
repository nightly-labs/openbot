### Fixed

- In the web app and on a computer joined to a server, a chat link to a folder outside the agent
  workspace, or to a folder that you added to the agent, now opens the folder for an owner or admin,
  as on the computer that runs the agent. Before, it showed an error with the code
  `host/400/team_api_error`. Other members still see only the workspace. The server must also be on
  the new version.
