### Fixed

- In a routine, a thread or a task, a Gemini agent that waits for a command that it started no
  longer shows its notes before the wait, such as "I will wait for the task to finish", as a
  separate reply. These notes are now in the collapsed steps, and only the reply after the command
  shows. When the agent writes no new reply after the command, its earlier text shows as the reply.
  On a joined server, the server must also be on this version.
