### Fixed

- A Hermes agent now shows the result of a subagent that it ran in the background. Before, when the
  subagent finished after the agent's turn had ended, the agent's reply did not show in the chat. This
  also works for a custom agent that runs `hermes acp`.
