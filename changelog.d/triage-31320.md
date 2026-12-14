### Fixed

- A Claude agent no longer gets pushed to check its background jobs again and again while they still
  run. When a job that the request started is still running, OpenBot waits for the job to report
  back, and does not ask the agent to confirm the result first.
