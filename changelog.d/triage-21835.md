### Fixed

- When a rate limit makes an agent wait for a backup model, the switch note now says "Provider error"
  instead of "Usage limit reached", and the switch-back note says that the provider error ended.
- A switch after a usage-limit or rate-limit wait now shows the provider's error in the switch message,
  and the log records it. Before, these switches showed no reason.
