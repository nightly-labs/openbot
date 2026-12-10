### Fixed

- Keep a Gemini agent working when Gemini is slow to answer OpenBot's check but still works. Before,
  OpenBot stopped the agent with "Gemini did not answer in time, so OpenBot ended its process" after
  30 seconds, also while Gemini still worked. OpenBot also gives Gemini more time to open a long chat
  again before it sends a message again. On a joined server, the server must also be on the new
  version.
