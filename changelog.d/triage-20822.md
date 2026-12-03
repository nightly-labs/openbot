### Fixed

- When the saved Gemini API key of Antigravity has no prepaid credits left, OpenBot now says so and tells you
  to add credits or remove the key to use your Google plan. Before, it showed only "Provider error", called
  the problem a rate limit, and went back to the key every 10 minutes, where the agent failed again.
