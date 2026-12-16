### Fixed

- A routine run with nothing to report no longer posts a placeholder such as `[NO_UPDATE]`,
  `(NO UPDATE)`, `[[]]` or `<!-- routine_no_update -->` in the chat. Before, some models wrote such
  a text instead of the exact no-update marker, and the chat showed it as a message with a
  notification. OpenBot now keeps the text in the closed routine run, as for other quiet runs. A
  real short report still shows.
