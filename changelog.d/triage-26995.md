### Fixed

- Show when ChatGPT tries a failed request again. Before, the chat showed only "Thinking it
  through…" for the first two tries, also when each try took more than a minute. Now the activity
  line shows "Trying ChatGPT again…" and how long the retries take, from the first try, and the
  agent's steps show the try number. When the agent answers again, the status goes away. On a joined
  server, the server must also be on the new version.
