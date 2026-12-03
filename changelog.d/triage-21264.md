### Fixed

- A link to a file in the shared folder now opens from the chat for a member of a server and for an agent
  set to Workspace only. Before, a link such as `../../Shared/report.md`, or a shared folder that is not in
  `~/OpenBot`, showed an error and the reference `host/404/team_api_error`. The server must also be on the
  new version.
- When a file link in the chat cannot open, the message now says that you can open only files in the
  agent's workspace or the shared folder, and to ask the agent to save a copy there. Before, it said that
  nothing existed at that place, also when the file existed.
