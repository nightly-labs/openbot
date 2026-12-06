### Fixed

- An agent export from Grok Bot now imports when some of its files have a full computer path as their
  name, such as `C:\Users\...`. The import leaves these files out and says how many in the review
  step. Before, the whole import stopped with only "The export could not be read." To import into a
  joined server, the server must also be on this version.
