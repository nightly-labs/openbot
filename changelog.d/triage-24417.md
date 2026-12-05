### Fixed

- A Mistral agent, and a custom agent that runs `vibe-acp`, now waits up to 15 minutes for a slow
  model, and the status line shows when Mistral Vibe tries a model call again. Before, OpenBot ended
  the turn after 5 minutes with "Mistral stopped responding" while Mistral Vibe still waited for the
  model. A joined server must also be on the new version.
