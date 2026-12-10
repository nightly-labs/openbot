### Fixed

- A Muse agent no longer fails each turn with "Recursive JSON schemas are not currently supported"
  after it loads a tool from an app that you signed in to, such as ElevenLabs. OpenBot now checks
  that app through the same sign-in connection as the agent, holds it back from Muse, and names it
  in the "MCP server not started" alert.
