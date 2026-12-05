### Fixed

- A Pi, DeepSeek, OpenRouter or Inception agent now answers again when its Pi session file is gone,
  for example after its session folder was deleted. OpenBot starts a new session in the same chat
  with the saved messages and sends the message again. Before, each message failed with "ENOENT: no
  such file or directory, open" until the agent was idle for 5 minutes or OpenBot restarted.
