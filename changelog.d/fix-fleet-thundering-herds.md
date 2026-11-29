### Changed

- Turn off tab sharing by default in the browser extension. Turn on "Share open tabs with agents"
  in the extension settings to let agents see and use your open tabs. Shared tab addresses no longer
  include query strings or page fragments, and the extension stops keeping a background server link
  open while tab sharing is off.

### Fixed

- Spread out desktop update checks, account refreshes, and reconnect retries across clients with
  random delays, and wait when the telemetry service asks clients to slow down. Before, many
  clients polled and retried at the same fixed intervals after an outage.
- Load published site assets faster by caching site route checks briefly at the edge and letting
  browsers cache non-HTML site assets.
