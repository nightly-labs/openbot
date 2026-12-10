### Fixed

- Keep routines running while OpenBot waits for idle agents to install an update or to restart.
  Before, a click on "Install update" while an agent worked stopped all scheduled routines and
  webhook routines until the restart. When the agents always had work, no routine ran again. Now
  routines run at their times during the wait, and they stop only when the restart starts.
