### Fixed

- When an agent edits a workflow and a step uses a `{{name}}` that no step before it gives, the agent
  now gets a correct note. With no answer fields before the step, the note says that the text stays as
  it is and tells the agent where to add the field, so the agent can correct the workflow.
