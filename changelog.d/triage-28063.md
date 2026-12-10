### Fixed

- An agent can read a very long page, such as a long chat, again. Before, each read of the page
  failed after a long wait with an error that said that a script on the page kept running, so the
  agent reloaded the page and failed again. Now the agent gets the page text and a note when the
  page has too many elements to list in time.
