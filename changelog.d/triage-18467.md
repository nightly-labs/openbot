### Fixed

- Retry on a failed workflow step now uses the workflow as it is now. When you added steps, links or answer fields after the run started, Retry starts a new run from that step, reuses the earlier answers, and starts the new connected steps. Without such changes, Retry stays in the same run, as before. A joined server must also be on this version.
