### Fixed

- A ChatGPT (Codex) agent no longer tries Codex's own browser and Computer Use tools, which cannot
  work in OpenBot. Before, a browser step could stop with "The browser access host is unavailable",
  and the chat could show a line such as `::browser-complete{title="…"}`. Now the agent uses the
  OpenBot browser, and OpenBot Computer Use when it is on for the agent. A chat of an agent with
  Computer Use on starts a new session once, at its next message, and keeps its history. Older
  messages keep the line. On a joined server, the server must also be on the new version.
