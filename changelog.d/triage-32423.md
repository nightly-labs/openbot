### Fixed

- Workflows: an agent step that finished its task no longer fails when its agent reports a failure with a reason that says nothing failed, such as "None; the query returned 50 posts". The step keeps the agent's answer, and the next steps run. A real failure still stops the workflow.
