### Fixed

- Chat apps: when the agent finishes but OpenBot cannot post its answer, the chat no longer says "OpenBot could not finish this request". It now says that the agent finished, that OpenBot could not confirm that the answer was posted, and that the person can send the message again. For Slack, Discord and Telegram, the agent's chat in OpenBot also shows a line for an answer that may not have arrived. The log names the step that failed.
