### Fixed

- When Hermes Agent cannot use the model of an agent, for example a local model whose server does not run, the chat now says that Hermes does not offer the model and tells you to choose another model. An agent with a backup model moves to it. Before, each message failed with "Internal error: model_resolution_failed".
