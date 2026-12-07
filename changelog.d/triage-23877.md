### Fixed

- An agent now continues your request after a task that it started sends its report, when the work is not
  done yet. Before, the agent often said that it would continue, and then it stopped until you sent a new
  message. While other tasks for the same request still run, the agent waits for their reports.
