### Fixed

- A request from one agent to a teammate that is busy now waits and runs after the teammate's current
  turn. Before, the request joined that turn, and when the teammate did not answer it, the asking
  agent got no result and no note, for example after a routine handed work to a teammate. This
  replaces the change in 0.72.0 that let a request join the running turn. Answers and notices from
  other agents still follow the "While working" setting. On a joined server, the server must also be
  on the new version.
