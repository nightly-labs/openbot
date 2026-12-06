### Fixed

- When an agent's model is not available on its model server, for example a local model that was removed, the chat now says that the provider could not find the model and tells you to choose another model for the agent. The reason from the model server shows below it. Before, the chat showed only a technical text such as "Internal error: model '…' not found". This applies to Hermes, OpenCode and custom agents. Backup models still take over as before.
