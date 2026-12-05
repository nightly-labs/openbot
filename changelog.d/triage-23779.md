### Fixed

- A Claude agent now gets the tools of an app back when the app refuses its first tool list for a
  short time, for example when several routines start at the same time. A routine connects to the
  app again before it starts, and a chat does it at a later message. Before, the agent worked
  without the tools of that app, and a routine gave partial results.
