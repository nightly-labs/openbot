### Fixed

- When adding or updating a Store agent on a joined server fails for an unexpected reason, the
  server now writes the cause to its log. Before, it wrote nothing, so nobody could find why the
  agent was not added. The app now shows "Request failed." for such a failure. A known reason, such
  as a removed Store agent, still shows its own message. The server must also be on the new version.
