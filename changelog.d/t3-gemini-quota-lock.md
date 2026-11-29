### Fixed

- When Google locks the Gemini models of your plan until a reset time ("Individual quota reached"),
  an Antigravity agent now waits until that time and shows when the limit resets, or moves to its
  backup model. Before, each new message started again and failed with the same error, and the
  error told you to choose another Gemini model, which had the same limit.
