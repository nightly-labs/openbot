### Fixed

- In a routine, a thread or a task, a Gemini agent that waits for a command that it started no
  longer shows its notes before the wait, such as "I will wait for the task to finish", as a
  separate reply on the phone. These notes are now in the collapsed steps, and only the reply after
  the command shows. When the agent writes no new reply after the command, its earlier text shows
  as the reply. The computer or server that runs the agent must be on the new OpenBot version.
