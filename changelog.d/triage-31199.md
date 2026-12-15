### Fixed

- A workflow step can now use the fields of its trigger when an agent or model step with answer
  fields is between them. Before, the step failed with "The answer fields of this workflow have a
  problem here", although the trigger gave the fields. Workflows that run today keep their
  results. On a joined server, the server must also be on this version.

### Added

- A manual trigger can have answer fields. An agent fills them when it runs the workflow for you,
  and every later step can use them. On a joined server, the server must also be on this version.
