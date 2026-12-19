### Fixed

- Gemini agents now use the API key in a `GEMINI_API_KEY` variable of the Gemini provider, in place of
  the Google plan. Before, the key was saved but Gemini kept the Google sign-in and showed the plan
  limit. When the key reaches its limit or Gemini refuses it, the message names the variable. On a
  joined server, the server must also be on this version.
