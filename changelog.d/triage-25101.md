### Fixed

- A browser tab no longer stays blocked after its page crashes. Before, when the page that OpenBot
  loaded again after a crash was busy or crashed again, each later browser action on that tab
  waited 2 minutes and then failed with "An earlier action on this tab did not finish". Now the
  set-up step after the reload stops after 10 seconds, and the next action runs.
