### Fixed

- OpenBot no longer runs out of memory when a page in the agent browser changes its address or
  title in a loop. Before, each change sent the full tab list to the window and to each joined
  client. On a busy server, these updates filled the memory of OpenBot until it stopped and
  started again. Address, title and loading updates of a page now go out at most 4 times each
  second, and the last update always shows the current state.
