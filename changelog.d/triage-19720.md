### Fixed

- An agent on a Gemini model now moves to its automatic backup model when Google answers with a
  server error (`Error 500`, `INTERNAL`). Before, the message stopped with "Gemini stopped because of
  an error" and the backup did not run.
- When a provider error stops a message and the backup model cannot take over because its provider
  is not connected, the error now says so and tells you to connect that provider in Providers.
  Before, the chat showed only the provider error.
