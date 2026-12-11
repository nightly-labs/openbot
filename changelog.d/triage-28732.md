### Fixed

- When a Docker or Umbrel server cannot make a user namespace at its start, the container log now
  shows the error and the host settings that can cause it. Before, the log always said to add the
  seccomp profile, also when the container already had it.
