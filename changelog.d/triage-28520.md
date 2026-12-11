### Fixed

- When you pause a routine, its scheduled runs that still wait in the agent's queue are cancelled.
  Before, such a run could start after the pause and send a failure notice. A run that already
  started continues to its end. On a joined server, the server must also be on this version.
- The notice of a routine run that stops with an error now says "A routine stopped with an error",
  and shows the routine name when notification previews are on. Before, it looked the same as a
  failed chat message.
