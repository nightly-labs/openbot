### Fixed

- Keep the API key form open when the agent's provider stops a tool call after a few minutes, such
  as Gemini after 3 minutes. Before, the form closed at that time, and a key that you typed after
  it, for example on your phone, was not saved. Now OpenBot saves the key and the agent gets it. On a
  joined server, the server must also be on the new version.
