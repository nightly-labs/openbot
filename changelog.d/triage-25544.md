### Fixed

- When a Pi model uses its whole output limit, for example on reasoning, before it writes an answer,
  the chat now says so and tells you what to do. Before, it showed only "Pi ended the turn with no
  answer". For a custom provider model, the message tells you to set a larger Max output in
  Settings > Custom provider.
