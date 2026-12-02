### Fixed

- An agent with its own provider process, such as an agent on a second Gemini account, now starts
  only one process when many messages or routines start at the same time. Before, it could start
  many processes that stayed in memory, so the server became low on memory and turns failed.
