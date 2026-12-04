### Fixed

- A custom agent that runs the Antigravity CLI (`agy`) now keeps working when the CLI cannot load its models
  for a moment, for example after a restart. Its models come back in the model list by themselves when the CLI
  can list them again, and a short gap no longer removes them from the list. When a chat opens with no models,
  OpenBot opens it one more time, and if there are still no models, the chat says that the agent could not load
  its models and to send the message again. When the CLI refuses a model, the agent moves to its next backup
  model, or the chat tells you to choose another model. Before, the model list showed only "Default", and each
  message failed with only "Unknown model ID". On a joined server, the server must also be on this version.
