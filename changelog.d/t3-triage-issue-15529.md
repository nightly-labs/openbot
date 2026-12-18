### Fixed

- Send OpenBot's local tool replies directly as JSON instead of an event stream when a tool call
  does not ask for progress updates. Before, Gemini agents on Windows could fail to connect to
  OpenBot's built-in and browser tools and answer without them. Update the server too when your
  agent runs on a joined server.
