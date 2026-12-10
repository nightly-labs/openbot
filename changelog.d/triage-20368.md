### Fixed

- When Gemini's safety filters block a request, a Gemini agent now stops and shows a clear message.
  Before, the agent kept working without a message when a background command finished, also in
  channel tasks.
