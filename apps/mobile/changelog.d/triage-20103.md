### Fixed

- When ChatGPT stops an answer before it is complete, the agent continues the answer one time by itself. When it stops again, a failed thread now says that the agent stopped before it finished its answer and that you can send the message again, not the provider text "Incomplete response returned". The server must also be on the new version for the automatic continuation.
