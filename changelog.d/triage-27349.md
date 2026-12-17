### Fixed

- Give the agents of a channel a new handoff budget when you send a follow-up to a task. Before, the
  handoffs to the subtasks that your follow-up replaced still counted, so the task stopped soon after
  with "passed this task between them too many times", although no loop occurred. A typed "continue"
  now also starts a stopped task with a new budget, as the **Continue** button does. On a joined
  server, the server must also be on the new version.
