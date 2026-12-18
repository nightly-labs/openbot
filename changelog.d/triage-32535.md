### Fixed

- Workflows: when an agent builds a workflow and gives answer fields to a manual trigger, OpenBot now refuses the change and tells the agent to test the run input with a rule condition, for example "The input is empty". Before, it kept the fields without a warning, but they did nothing, so the agent could tell you about an input field that the run did not have.
