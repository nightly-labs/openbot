### Fixed

- A Gemini agent keeps its model, such as Gemini 4 Neon, when Gemini starts and lists only part of its
  models for a short time. Before, the agent moved to another Gemini model and stayed there. Now it moves
  only when two Gemini starts in a row do not list its model.
