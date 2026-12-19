### Fixed

- With Gemini live voice on, a voice conversation now always starts Gemini live voice and does not
  download a local voice model. Before, when the server of the agent was too old for Gemini live
  voice or had no Gemini API key of its own, the app started the normal voice conversation and
  downloaded a local voice model with no message. Now the voice bar says what to do: update
  OpenBot on the server, or let an owner or admin add the key in Server settings → Agent defaults.
