### Fixed

- A custom agent that you select while an agent works now handles the next message. Before, when the
  custom agent's models were still loading, OpenBot removed the change and the next message ran on the
  old provider. Now the message waits until the models load, for up to 3 minutes. When the models do
  not load, the chat shows why the agent did not switch, and the error stays after the next reply.
