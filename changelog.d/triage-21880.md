### Fixed

- An agent or a routine that reads Discord history now knows which messages mention @OpenBot, so it
  can answer them. Before, the mention was removed from the text and nothing showed it. This needs
  the new OpenBot Discord service too; until it is deployed, history reads work as before.
