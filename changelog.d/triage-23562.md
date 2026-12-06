### Fixed

- When you type `/model` in a Hermes Agent chat and Hermes cannot find that model or provider, the chat now says that Hermes could not change to the model and tells you to check the names or select a model in the model picker. The agent keeps its model and does not move to its backup model. Before, the message failed with "Internal error: model_resolution_failed".
