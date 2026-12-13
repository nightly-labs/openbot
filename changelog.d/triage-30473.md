### Fixed

- A workflow run from a step that a condition skipped no longer ends at once with nothing done.
  OpenBot now says that the condition gave the other answer, and tells you to run from the
  condition or from an earlier step. On the desktop and the web, "Run from this step" is
  unavailable for such a step.
