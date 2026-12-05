### Fixed

- On Windows, a long job that an agent starts in the background, such as a build or a watcher that
  wakes the agent when the job ends, now keeps running after the agent's session stops. Before, the
  job stopped when OpenBot stopped an idle agent session, and a request that waited for its result did
  not continue.
