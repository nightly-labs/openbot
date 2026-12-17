### Fixed

- A scheduled routine set to "Run once when OpenBot opens" now runs one more time when its AI provider
  stops during the run, also when the provider stops just before OpenBot restarts. Before, that run
  stayed interrupted and the scheduled slot had no result.
