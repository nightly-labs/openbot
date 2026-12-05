### Fixed

- Routines now run on time while OpenBot waits for idle agents to restart or to install an update.
  Before, all routines stopped for the whole wait, and the wait can take hours when agents keep
  working. Routines stop only when the restart starts, and the routines that were due then run once
  after it.
