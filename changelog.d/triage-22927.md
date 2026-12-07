### Fixed

- An agent on the Pi runtime with a custom provider for the Gemini API
  (`https://generativelanguage.googleapis.com/v1beta/openai`, with the key in the API key field) can now
  use tools with Gemini 3 models.
  Before, the request after the first tool call failed with "Function call is missing a
  thought_signature". OpenBot now uses Pi's own Gemini API for this address, and you do not change
  your settings. On a joined server, the server must also be on this version.
