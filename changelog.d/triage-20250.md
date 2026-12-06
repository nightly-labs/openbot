### Fixed

- An agent can now send a file of up to approximately 45 MB to an MCP app that you signed in to in
  OpenBot. Before, a request larger than 4 MB stopped with "Transport send error" and did not get to
  the app. When a file is too large, the agent now tells you so and asks for a smaller file.
