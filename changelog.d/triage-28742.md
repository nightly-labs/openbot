### Fixed

- Usage now counts the cached input tokens of the first Claude turn after a session resumes. Before,
  that turn could show 0 cached tokens and a cost estimate that was too low, mostly with a custom API
  endpoint.
