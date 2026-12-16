### Fixed

- A workflow webhook trigger with fields now accepts a request that gives the fields at the top level
  of the body, the same as a run started from the app, and a request with no `type`. Before, OpenBot
  refused these requests with an empty `400`. The server must also be on the new version.
