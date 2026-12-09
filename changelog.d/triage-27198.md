### Fixed

- Stop agents from saving workflow steps with an empty task. When an agent gave a step a field that
  the step does not have, such as "instructions" in place of the task, OpenBot saved the step with no
  task and told the agent that the change worked. Now OpenBot refuses the change and gives the agent
  the correct fields, so the agent can try again. On a joined server, the server must also be on the
  new version.
