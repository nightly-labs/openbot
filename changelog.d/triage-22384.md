### Fixed

- When the default model of Hermes Agent has a context window smaller than the 64,000 tokens that Hermes needs, OpenBot no longer shows an "Internal error" message over the open chat each time it opens, and it no longer tries to start Hermes again and again. The Hermes provider status, and the chat of an agent that uses Hermes, now say what to change in Hermes.
