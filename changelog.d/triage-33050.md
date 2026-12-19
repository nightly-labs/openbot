### Fixed

- Continue a Codex agent's chat after OpenBot closes unexpectedly and Codex finds the saved session file empty. Before, each new message in that chat failed with "rollout at … is empty". Now the chat continues in a new Codex session that gets the saved messages, and the empty file stays where it is.
