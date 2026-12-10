### Fixed

- A scheduled routine of a Pi agent now waits and tries again when Pi stops before the run starts,
  as it does when the provider does not start. Before, the run failed at once with "Pi process
  closed (0)." and you had to start it again by hand. On a joined server, the server must also be
  on the new version.
