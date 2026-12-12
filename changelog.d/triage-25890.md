### Fixed

- A custom agent that starts Hermes with its `hermes-acp` launcher now works as one that starts it with `hermes`. When Hermes gives no reply, the chat says that Hermes ended the turn with no answer, and the agent's backup models can take over. Before, the chat showed "⚠️ No reply: … didn't produce a reply this time, even after retries" as the agent's reply.
