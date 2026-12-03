### Fixed

- On a Mac, a long job that an agent starts in the background, such as a build or a watcher that
  wakes the agent when the job ends, now keeps running after the agent's command ends. Before, the
  job could stop at once with an empty log, and a request that waited for its result did not
  continue.
