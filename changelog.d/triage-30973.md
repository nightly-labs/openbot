### Fixed

- When an app's server asks a Claude agent for approval and its tool returns without the answer, the
  chat no longer shows a question card that waits until the end of the turn. A card that shows while
  the tool runs expires when the tool returns, and the agent shows as working again.
