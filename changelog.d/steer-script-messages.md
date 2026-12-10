### Added

- A Local scripts message can steer a running agent turn. Add `"mode": "steer"` to
  `POST /v1/agents/:agentId/messages`, and the message follows the agent's busy-message mode like a
  message typed in the app, and waits in the queue when the provider cannot steer. Without `mode`, a
  message still waits for a turn of its own.
