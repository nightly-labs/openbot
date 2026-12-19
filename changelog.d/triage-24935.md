### Fixed

- A chat no longer fails on each message when the model refuses its history because the history has two
  results for one tool call (the "Duplicate function_call_output" error, seen with Muse). OpenBot now
  starts a new session of the provider with the chat history, sends the message again when it can, and
  shows a plain message instead of the raw API error.
