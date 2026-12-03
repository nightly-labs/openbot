### Fixed

- When you send an OpenCode command such as `/review` and OpenCode does not send its answer back,
  the chat no longer says that the model gave no answer and asks you to choose another model. It now
  says that OpenCode started the command, tells you not to send the command again, and tells you to
  ask the agent for the result. OpenBot also no longer runs the command again on a backup model.
