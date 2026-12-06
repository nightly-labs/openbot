### Fixed

- An Antigravity reply no longer ends with the text `<!-- GOAL_COMPLETE -->` or `<!-- GOAL_CANCELLED -->`
  after a `/goal` task. Antigravity writes this marker for itself, and OpenBot now removes it from the reply.
