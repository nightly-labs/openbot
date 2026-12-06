### Fixed

- When an agent sets up a webhook routine for AgentMail, Svix or Composio, it now tells you to select
  "Use the sender's secret" and paste the sender's secret. It also knows that these senders can use
  the `svix-` header names. Before, the agent could say that OpenBot does not accept these requests,
  and each request failed with 401.
