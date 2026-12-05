### Fixed

- A Claude agent routine now gets the tools of an app when the app refuses the first tool list for a
  short time, for example when several routines start at the same time. Before, the routine ran
  without the tools of that app and gave partial results.
