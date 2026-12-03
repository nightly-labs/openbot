### Fixed

- Composio and other Standard Webhooks senders no longer show a failed delivery when a webhook routine
  gets their event. Before, OpenBot answered `202`, and Composio counts only `200` or `201` as success.
  The server does not need an update.
