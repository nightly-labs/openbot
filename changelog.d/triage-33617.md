### Fixed

- On Windows and Linux, apps connected through MCP could create an agent that could not start a task with Workspace only. OpenBot now selects an available provider that supports this access and reports the provider and model. If none is available, OpenBot stops before it creates the agent. Update the server to get this fix.
