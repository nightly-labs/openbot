### Fixed

- On Windows, an agent can now save a skill from a folder in its workspace when it writes the folder
  path with backslashes, for example `skills\weekly-report`. A folder path that ends with a slash also
  works now. Before, the agent got "Use a relative skill folder inside the current agent workspace."
  and could not save the skill.
