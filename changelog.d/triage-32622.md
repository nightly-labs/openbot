### Fixed

- A request or message to a Claude agent now waits and tries again when the agent's Claude session closes while the message starts. Before, the message failed with "Claude input queue is closed.", and an agent that sent a request to a teammate got a "blocked" note and no reply.
