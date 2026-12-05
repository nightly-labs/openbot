### Changed

- When an agent reads the same web page again in the same task, OpenBot now sends only the parts of
  the page that changed. On a test flow of 32 browser steps, this used 74% fewer tokens. The agent
  can still ask for the full page.
