### Changed

- Add a "Share browser tabs" switch to the browser extension settings. Tab sharing stays on after
  the update; turn the switch off to stop agents from seeing and using your open tabs. Shared tab
  addresses no longer include query strings or page fragments, and the extension stops keeping a
  background server link open while tab sharing is off.

### Fixed

- Spread out desktop update checks, account refreshes, and reconnect retries across clients with
  random delays, and wait when the telemetry service asks clients to slow down. Before, many
  clients polled and retried at the same fixed intervals after an outage.
- Load published site pages and assets faster by caching site route checks briefly at the edge.
